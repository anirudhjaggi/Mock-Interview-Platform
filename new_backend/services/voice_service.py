import logging
import httpx
from fastapi import HTTPException
from config import settings, ULTRAVOX_API_URL

logger = logging.getLogger(__name__)

async def _create_ultravox_call(system_prompt: str, candidate_name: str) -> dict:
    """Call Ultravox API to create a new voice call (legacy helper)."""
    payload = {
        "systemPrompt": system_prompt,
        "model": "fixie-ai/ultravox",
        "voice": "Chinmay-English-Indian",
        "temperature": 0.3,
        "maxDuration": 1800,  # 30 minutes max
        "templateContext": {
            "candidateName": candidate_name,
        },
    }

    async with httpx.AsyncClient() as client:
        response = await client.post(
            ULTRAVOX_API_URL,
            json=payload,
            headers={
                "Content-Type": "application/json",
                "X-API-Key": settings.ultravox_api_key,
            },
            timeout=30.0,
        )

    if response.status_code < 200 or response.status_code >= 300:
        raise HTTPException(
            status_code=response.status_code,
            detail=f"Ultravox API error ({response.status_code}): {response.text}",
        )

    return response.json()

async def _get_call_transcript(call_id: str) -> dict:
    """Fetch messages/transcript for a completed Ultravox call."""
    url = f"{ULTRAVOX_API_URL}/{call_id}/messages"
    logger.info(f"[VoiceService] Fetching transcript from: {url}")

    async with httpx.AsyncClient() as client:
        response = await client.get(
            url,
            headers={"X-API-Key": settings.ultravox_api_key},
            timeout=30.0,
        )

    # Bug #4 fix: check HTTP status before returning
    if response.status_code < 200 or response.status_code >= 300:
        logger.error(
            f"[VoiceService] Ultravox transcript API returned {response.status_code}: {response.text}"
        )
        raise Exception(
            f"Ultravox transcript API error ({response.status_code}): {response.text}"
        )

    data = response.json()
    logger.info(f"[VoiceService] Transcript response keys: {list(data.keys())}")
    return data
