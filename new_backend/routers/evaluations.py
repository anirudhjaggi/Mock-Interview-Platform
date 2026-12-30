import logging
import json
import io
import PyPDF2
from fastapi import APIRouter, HTTPException, UploadFile, File

from config import supabase
from models import SaveTranscriptRequest, SaveEvaluationRequest, EvaluateInterviewRequest
from database import save_evaluation_score, update_interview_session
from groq_integration import evaluate_interview_with_llama, extract_resume_json
from services.interview_service import _now_iso

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Evaluations and Transcripts"])

@router.post("/api/parse-resume")
async def parse_resume(file: UploadFile = File(...)):
    try:
        if not file.filename.endswith(".pdf"):
            raise HTTPException(status_code=400, detail="Only PDF files are supported.")
            
        logger.info(f"[API] Parsing resume file: {file.filename}")
        content = await file.read()
        
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(content))
        raw_text = ""
        for page in pdf_reader.pages:
            raw_text += page.extract_text() + "\n"
            
        if not raw_text.strip():
            raise HTTPException(status_code=400, detail="Could not extract text from the PDF.")
            
        structured_json_str = await extract_resume_json(raw_text)
        structured_json = json.loads(structured_json_str)
        
        return {
            "success": True,
            "parsed_data": structured_json
        }
    except json.JSONDecodeError:
        logger.error("[API] Failed to decode JSON from Groq")
        raise HTTPException(status_code=500, detail="Failed to parse resume into structured JSON.")
    except Exception as error:
        logger.error(f"[API] Error parsing resume: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/api/save-transcript")
async def save_transcript(req: SaveTranscriptRequest):
    try:
        logger.info(
            f"[API] Saving transcript: interviewId={req.interviewId}, "
            f"speaker={req.speaker}, textLength={len(req.transcript) if req.transcript else 0}"
        )

        if not req.interviewId or not req.speaker or not req.transcript:
            raise HTTPException(status_code=400, detail="Missing required fields")

        result = (
            supabase.table("transcripts")
            .insert(
                {
                    "interview_id": req.interviewId,
                    "call_id": req.callId or "",
                    "speaker": req.speaker,
                    "transcript": req.transcript,
                    "timestamp": req.timestamp or _now_iso(),
                    "created_at": _now_iso(),
                }
            )
            .execute()
        )

        data = result.data
        if not data:
            raise Exception("Failed to save transcript")

        return {"success": True, "transcript": data[0]}
    except HTTPException:
        raise
    except Exception as error:
        logger.error(f"[API] Error saving transcript: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/api/save-evaluation")
async def save_evaluation(req: SaveEvaluationRequest):
    try:
        evaluation = await save_evaluation_score(
            interview_id=req.interviewId,
            problem_solving=req.problemSolving or 0,
            communication=req.communication or 0,
            technical_depth=req.technicalDepth or 0,
            adaptability=req.adaptability or 0,
            notes=req.notes or "",
        )

        await update_interview_session(req.interviewId, {"status": "evaluated"})

        return {
            "success": True,
            "evaluation": evaluation[0] if evaluation else None,
            "message": "Evaluation saved successfully",
        }
    except Exception as error:
        logger.error(f"Error saving evaluation: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/api/evaluate-interview")
async def evaluate_interview(req: EvaluateInterviewRequest):
    try:
        if not req.interview_id or not req.transcript:
            raise HTTPException(
                status_code=400,
                detail="Missing required fields: interview_id and transcript",
            )

        logger.info(f"[API] Evaluating interview: {req.interview_id}")

        evaluation = await evaluate_interview_with_llama(
            candidate_name=req.candidate_name or "Candidate",
            role=req.role or "Position",
            interview_type=req.interview_type or "Technical",
            transcript=req.transcript,
        )

        result = (
            supabase.table("evaluations")
            .upsert(
                {
                    "interview_id": req.interview_id,
                    "problem_solving": evaluation.get("problem_solving"),
                    "communication": evaluation.get("communication"),
                    "technical_depth": evaluation.get("technical_depth"),
                    "adaptability": evaluation.get("adaptability"),
                    "overall_score": evaluation.get("overall_score"),
                    "full_report": evaluation.get("full_report"),
                    "groq_feedback": json.dumps(evaluation.get("groq_feedback")) if isinstance(evaluation.get("groq_feedback"), dict) else evaluation.get("groq_feedback"),
                    "created_at": _now_iso(),
                    "updated_at": _now_iso(),
                },
                on_conflict="interview_id",
            )
            .execute()
        )

        data = result.data
        return {
            "success": True,
            "evaluation": data[0] if data else None,
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.error(f"[API] Error evaluating interview: {error}")
        raise HTTPException(status_code=500, detail=str(error))
