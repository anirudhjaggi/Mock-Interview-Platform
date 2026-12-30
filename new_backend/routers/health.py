from fastapi import APIRouter
from datetime import datetime, timezone

router = APIRouter(tags=["Health"])

def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

@router.get("/api/health")
async def health_check():
    return {"status": "ok", "timestamp": _now_iso()}
