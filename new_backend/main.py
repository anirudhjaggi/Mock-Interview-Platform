import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from routers import health, interviews, voice, evaluations

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"✅ Interview Platform API running on port {settings.port}")
    logger.info(f"📞 Ultravox API Key configured: {'Yes' if settings.ultravox_api_key else 'No'}")
    logger.info(f"🗄️  Database configured: {'Yes' if settings.supabase_url else 'No'}")
    logger.info(f"🤖 Groq API Key configured: {'Yes' if settings.groq_api_key else 'No'}")
    yield

app = FastAPI(
    title="Interview Platform API",
    description="Backend API for AI-powered interview platform using Ultravox",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(interviews.router)
app.include_router(voice.router)
app.include_router(evaluations.router)
