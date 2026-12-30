import logging
from typing import Optional
from fastapi import APIRouter, HTTPException
from config import supabase
from models import ScheduleInterviewRequest, UpdateInterviewRequest
from database import create_interview_session
from services.interview_service import _now_iso

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Interviews"])

@router.post("/api/schedule-interview")
async def schedule_interview(req: ScheduleInterviewRequest):
    try:
        if not req.candidateName or not req.candidateEmail or not req.role:
            raise HTTPException(status_code=400, detail="Missing required fields")

        interview = await create_interview_session(
            candidate_name=req.candidateName,
            candidate_email=req.candidateEmail,
            role=req.role,
            notes=req.notes or "",
            user_id=req.userId,
            metadata={
                "interviewType": req.interviewType or "Technical",
                "agentName": req.agentName or "Chinmay",
                "companyName": req.companyName,
                "resume": req.resume,
                "customInstructions": req.customInstructions,
            },
        )

        return {
            "success": True,
            "interviewId": interview[0]["id"],
            "message": "Interview scheduled successfully",
        }
    except HTTPException:
        raise
    except Exception as error:
        logger.error(f"Error scheduling interview: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/api/interview/{interview_id}")
async def get_interview(interview_id: int):
    try:
        interview_result = (
            supabase.table("interviews")
            .select("*")
            .eq("id", interview_id)
            .single()
            .execute()
        )
        interview = interview_result.data

        transcript_result = (
            supabase.table("transcripts")
            .select("*")
            .eq("interview_id", interview_id)
            .order("created_at", desc=False)
            .execute()
        )
        transcripts = transcript_result.data or []

        evaluation_result = (
            supabase.table("evaluations")
            .select("*")
            .eq("interview_id", interview_id)
            .execute()
        )
        evaluations = evaluation_result.data or []
        evaluation = evaluations[0] if evaluations else None

        return {
            "interview": interview,
            "transcripts": transcripts,
            "evaluation": evaluation,
        }
    except Exception as error:
        logger.error(f"Error fetching interview: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/api/interviews")
async def get_all_interviews(userId: Optional[str] = None, email: Optional[str] = None):
    try:
        if not userId and not email:
            logger.info("[API] get_all_interviews requested without userId or email. Returning empty list.")
            return {"interviews": []}

        query = supabase.table("interview_summaries").select("*").order("created_at", desc=True)
        if userId and email:
            query = query.or_(f"created_by.eq.{userId},candidate_email.eq.{email}")
        elif userId:
            query = query.eq("created_by", userId)
        elif email:
            query = query.eq("candidate_email", email)

        result = query.execute()
        return {"interviews": result.data or []}
    except Exception as error:
        logger.error(f"Error fetching interviews: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.patch("/api/interview/{interview_id}")
async def update_interview(interview_id: int, req: UpdateInterviewRequest):
    try:
        logger.info(f"[API] Updating interview: {interview_id}")
        updates = {k: v for k, v in req.model_dump().items() if v is not None}
        updates["updated_at"] = _now_iso()

        result = (
            supabase.table("interviews")
            .update(updates)
            .eq("id", interview_id)
            .execute()
        )

        data = result.data
        return {"success": True, "interview": data[0] if data else None}
    except Exception as error:
        logger.error(f"[API] Error in PATCH interview: {error}")
        raise HTTPException(status_code=500, detail=str(error))


@router.delete("/api/interview/{interview_id}")
async def delete_interview(interview_id: int):
    try:
        logger.info(f"[API] Deleting interview: {interview_id}")

        # Explicitly delete child records (evaluations and transcripts) first
        try:
            supabase.table("evaluations").delete().eq("interview_id", interview_id).execute()
        except Exception as e:
            logger.warning(f"[API] Note while deleting evaluations for {interview_id}: {e}")

        try:
            supabase.table("transcripts").delete().eq("interview_id", interview_id).execute()
        except Exception as e:
            logger.warning(f"[API] Note while deleting transcripts for {interview_id}: {e}")

        # Delete interview record
        result = supabase.table("interviews").delete().eq("id", interview_id).execute()

        return {"success": True, "message": f"Interview {interview_id} deleted successfully"}
    except Exception as error:
        logger.error(f"[API] Error deleting interview {interview_id}: {error}")
        raise HTTPException(status_code=500, detail=str(error))
