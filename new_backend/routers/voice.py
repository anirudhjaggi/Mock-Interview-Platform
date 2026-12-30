import logging
import json
from datetime import datetime, timezone
import httpx
from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect, BackgroundTasks

from config import settings, supabase, ULTRAVOX_API_URL, INTERVIEW_SYSTEM_PROMPT, INTERVIEW_PROMPTS
from models import StartVoiceSessionRequest, CreateCallRequest, CallEndedWebhook, StopInterviewRequest
from database import update_interview_session, save_interview_transcript
from services.voice_service import _create_ultravox_call, _get_call_transcript
from services.interview_service import process_interview_background_task, _now_iso
from services.session_manager import active_sessions

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Voice Sessions"])

@router.post("/api/start-voice-session")
async def start_voice_session(req: StartVoiceSessionRequest):
    logger.info(
        f"[API] start-voice-session request: interviewId={req.interviewId}, "
        f"candidateName={req.candidateName}, interviewType={req.interviewType}"
    )
    try:
        interview_result = (
            supabase.table("interviews")
            .select("agent_name, company_name, role, resume")
            .eq("id", req.interviewId)
            .single()
            .execute()
        )
        interview_data = interview_result.data if isinstance(interview_result.data, dict) else {}

        agent_name = str(interview_data.get("agent_name") or req.agentName or "Chinmay")
        company_name = str(interview_data.get("company_name") or req.companyName or "our company")
        db_role = interview_data.get("role")
        db_resume = interview_data.get("resume")
        
        final_role = str(req.role or db_role or "the open position")
        final_resume = str(req.resume or db_resume or "No resume provided")

        system_prompt = INTERVIEW_SYSTEM_PROMPT

        if req.interviewType and req.interviewType in INTERVIEW_PROMPTS:
            prompt_template = INTERVIEW_PROMPTS[req.interviewType]
            system_prompt = (
                prompt_template
                .replace("{role}", final_role)
                .replace("{resume}", final_resume)
                .replace("{customInstructions}", str(req.customInstructions or ""))
                .replace("{agentName}", agent_name)
                .replace("{companyName}", company_name)
            )
        else:
            system_prompt = (
                INTERVIEW_SYSTEM_PROMPT
                .replace("{candidateName}", str(req.candidateName or ""))
                .replace("{role}", final_role)
                .replace("{resume}", final_resume)
            )

        call_payload = {
            "systemPrompt": system_prompt,
            "model": "fixie-ai/ultravox",
            "voice": "Chinmay-English-Indian",
            "temperature": 0.3,
            "maxDuration": "600s",
            "metadata": {
                "candidateName": str(req.candidateName or ""),
                "candidateEmail": str(req.candidateEmail or ""),
                "role": str(final_role),
                "interviewType": str(req.interviewType or "Technical"),
                "agentName": str(agent_name or "Chinmay"),
                "companyName": str(company_name or "our company"),
                "resume": "provided" if final_resume != "No resume provided" else "not_provided",
                "interviewId": str(req.interviewId),
            },
        }

        async with httpx.AsyncClient() as client:
            response = await client.post(
                ULTRAVOX_API_URL,
                json=call_payload,
                headers={
                    "Content-Type": "application/json",
                    "X-API-Key": str(settings.ultravox_api_key),
                },
                timeout=30.0,
            )

        if response.status_code < 200 or response.status_code >= 300:
            raise HTTPException(
                status_code=response.status_code,
                detail=f"API error {response.status_code}: {response.text}",
            )

        call_response = response.json()
        join_url = (
            call_response.get("joinUrl")
            or call_response.get("livekit_url")
            or call_response.get("livekitUrl")
        )
        call_id = call_response.get("callId") or call_response.get("id")

        if not join_url:
            raise HTTPException(
                status_code=500,
                detail=f"Ultravox API did not return a joinUrl. Response: {json.dumps(call_response)}",
            )

        await update_interview_session(req.interviewId, {
            "status": "in_progress",
            "call_id": call_id,
            "started_at": _now_iso(),
        })

        return {
            "success": True,
            "joinUrl": join_url,
            "callId": call_id,
        }

    except HTTPException:
        raise
    except Exception as error:
        logger.error(f"[API] Error in voice session: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/api/create-call")
async def create_call(req: CreateCallRequest):
    try:
        call_data = await _create_ultravox_call(INTERVIEW_SYSTEM_PROMPT, req.candidateName)
        await update_interview_session(req.interviewId, {
            "status": "in_progress",
            "call_id": call_data.get("callId"),
            "started_at": _now_iso(),
        })
        return {
            "success": True,
            "callId": call_data.get("callId"),
            "joinUrl": call_data.get("joinUrl"),
            "message": "Call created successfully",
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.error(f"Error creating call: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/api/webhooks/call-ended")
async def webhook_call_ended(req: CallEndedWebhook):
    try:
        messages = await _get_call_transcript(req.callId)
        transcript = ""
        summary = ""

        msg_list = messages.get("messages", []) or messages.get("results", [])
        if isinstance(msg_list, list) and msg_list:
            transcript = "\n".join(
                f"{msg.get('role', '')}: {msg.get('text', '')}" for msg in msg_list if isinstance(msg, dict)
            )
            last_message = msg_list[-1]
            summary = str(last_message.get("text", "")) if isinstance(last_message, dict) else ""

        await save_interview_transcript(req.interviewId, req.callId, transcript, summary)

        interview_result = supabase.table("interviews").select("started_at").eq("id", req.interviewId).single().execute()
        duration = None
        now_dt = datetime.now(timezone.utc)
        
        interview_data = interview_result.data if isinstance(interview_result.data, dict) else {}
        started_at = interview_data.get("started_at")
        if started_at and isinstance(started_at, str):
            try:
                started_str = started_at.replace("Z", "+00:00")
                started_dt = datetime.fromisoformat(started_str)
                duration = int((now_dt - started_dt).total_seconds())
            except Exception as e:
                logger.warning(f"[API] Could not calculate duration for webhook {req.interviewId}: {e}")

        await update_interview_session(req.interviewId, {
            "status": "completed",
            "ended_at": now_dt.isoformat(),
            "duration_seconds": duration,
            "end_reason": req.endReason or "ultravox_webhook",
        })

        return {"success": True, "message": "Call ended and transcript saved"}
    except Exception as error:
        logger.error(f"Error processing call end: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/api/stop-interview")
async def stop_interview(req: StopInterviewRequest, background_tasks: BackgroundTasks):
    try:
        session_data = active_sessions.get(req.interviewId)
        if session_data:
            ws_client = session_data.get("wsClient")
            if ws_client:
                await ws_client.stop()
            audio_ws = session_data.get("audioWs")
            if audio_ws:
                await audio_ws.close()
            del active_sessions[req.interviewId]
            logger.info(f"[API] Interview session stopped: {req.interviewId}")

        interview_result = supabase.table("interviews").select("started_at").eq("id", req.interviewId).single().execute()
        duration = None
        now_dt = datetime.now(timezone.utc)
        
        interview_data = interview_result.data if isinstance(interview_result.data, dict) else {}
        started_at = interview_data.get("started_at")
        if started_at and isinstance(started_at, str):
            try:
                started_str = started_at.replace("Z", "+00:00")
                started_dt = datetime.fromisoformat(started_str)
                duration = int((now_dt - started_dt).total_seconds())
            except Exception as e:
                logger.warning(f"[API] Could not calculate duration for {req.interviewId}: {e}")

        await update_interview_session(req.interviewId, {
            "status": "processing",
            "ended_at": now_dt.isoformat(),
            "duration_seconds": duration,
            "end_reason": "user_ended"
        })

        background_tasks.add_task(process_interview_background_task, req.interviewId)

        return {"success": True, "message": "Interview stopped and processing started"}
    except Exception as error:
        logger.error(f"Error stopping interview: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.websocket("/api/audio-stream/{interview_id}")
async def audio_stream_websocket(websocket: WebSocket, interview_id: int):
    await websocket.accept()
    logger.info(f"[WebSocket] Audio stream connected for interview: {interview_id}")
    try:
        session_data = active_sessions.get(interview_id, {})
        session_data["audioWs"] = websocket
        active_sessions[interview_id] = session_data

        while True:
            audio_buffer = await websocket.receive_bytes()
            if interview_id in active_sessions:
                ws_client = active_sessions[interview_id].get("wsClient")
                if ws_client:
                    await ws_client.send_audio(audio_buffer)
                else:
                    logger.warning(f"[WebSocket] No active session found for interview: {interview_id}")
    except WebSocketDisconnect:
        logger.info(f"[WebSocket] Audio stream closed for interview: {interview_id}")
    except Exception as error:
        logger.error(f"[WebSocket] Audio stream error: {error}")
    finally:
        if interview_id in active_sessions:
            ws_client = active_sessions[interview_id].get("wsClient")
            if ws_client:
                await ws_client.stop()
            del active_sessions[interview_id]
            logger.info(f"[WebSocket] Session cleaned up for interview: {interview_id}")
