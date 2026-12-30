import logging
import json
from datetime import datetime, timezone
import asyncio

from config import supabase
from database import update_interview_session, save_interview_transcript
from groq_integration import evaluate_interview_with_llama
from services.voice_service import _get_call_transcript

logger = logging.getLogger(__name__)

def _now_iso() -> str:
    """Current UTC timestamp as ISO string."""
    return datetime.now(timezone.utc).isoformat()

async def process_interview_background_task(interview_id: int):
    try:
        logger.info(f"[Process] Starting background processing for interview {interview_id}")
        
        # Fetch interview details
        interview_result = supabase.table("interviews").select("*").eq("id", interview_id).single().execute()
        interview = interview_result.data if isinstance(interview_result.data, dict) else None
        if not interview or not interview.get("call_id"):
            logger.error(f"[Process] Interview {interview_id} not found or no call_id")
            await update_interview_session(interview_id, {"status": "completed"})
            return
            
        call_id = str(interview["call_id"])
        
        # Wait for Ultravox to finalize transcript
        await asyncio.sleep(6)
        
        # Fetch transcript with retry mechanism
        transcript = ""
        summary = ""
        for attempt in range(4):
            try:
                messages = await _get_call_transcript(call_id)
                msg_list = messages.get("messages", []) or messages.get("results", [])
                if isinstance(msg_list, list) and msg_list:
                    transcript = "\n".join(
                        f"{str(msg.get('role', '')).replace('MESSAGE_ROLE_', '')}: {msg.get('text', '')}"
                        for msg in msg_list
                        if isinstance(msg, dict)
                    )
                    last_message = msg_list[-1]
                    summary = str(last_message.get("text", "")) if isinstance(last_message, dict) else ""
                    if transcript.strip():
                        break
            except Exception as fetch_err:
                logger.warning(f"[Process] Attempt {attempt + 1} fetching transcript for call {call_id}: {fetch_err}")
            await asyncio.sleep(3)

        # Fallback: check if transcript was already saved in DB (e.g. by webhook)
        if not transcript.strip():
            existing = (
                supabase.table("transcripts")
                .select("transcript, summary")
                .eq("interview_id", interview_id)
                .order("id", desc=True)
                .limit(1)
                .execute()
            )
            if existing.data and len(existing.data) > 0 and isinstance(existing.data[0], dict):
                transcript = str(existing.data[0].get("transcript", ""))
                summary = str(existing.data[0].get("summary", ""))
                logger.info(f"[Process] Retrieved transcript from existing database record for interview {interview_id}")
            
        # Save transcript
        if transcript.strip():
            # Check if already saved to avoid duplicate transcript entries
            existing_t = supabase.table("transcripts").select("id").eq("interview_id", interview_id).execute()
            if not existing_t.data:
                await save_interview_transcript(interview_id, call_id, transcript, summary)
            
            # Evaluate with Groq
            logger.info(f"[Process] Evaluating transcript for {interview_id}...")
            evaluation = await evaluate_interview_with_llama(
                candidate_name=str(interview.get("candidate_name") or "Candidate"),
                role=str(interview.get("role") or "Position"),
                interview_type=str(interview.get("interview_type") or "Technical"),
                transcript=transcript
            )
            
            # Save evaluation
            supabase.table("evaluations").upsert({
                "interview_id": interview_id,
                "problem_solving": evaluation.get("problem_solving"),
                "communication": evaluation.get("communication"),
                "technical_depth": evaluation.get("technical_depth"),
                "adaptability": evaluation.get("adaptability"),
                "overall_score": evaluation.get("overall_score"),
                "full_report": evaluation.get("full_report"),
                "groq_feedback": json.dumps(evaluation.get("groq_feedback")) if isinstance(evaluation.get("groq_feedback"), dict) else evaluation.get("groq_feedback"),
                "created_at": _now_iso(),
                "updated_at": _now_iso()
            }, on_conflict="interview_id").execute()
            
            # Update status to evaluated
            await update_interview_session(interview_id, {"status": "evaluated"})
            logger.info(f"[Process] Evaluation complete and saved for {interview_id}.")
        else:
            logger.warning(f"[Process] No transcript found for interview {interview_id}")
            await update_interview_session(interview_id, {"status": "completed"})
            
    except Exception as e:
        logger.error(f"[Process] Background task failed for {interview_id}: {e}")
        # Mark as completed even if evaluation fails
        await update_interview_session(interview_id, {"status": "completed"})
