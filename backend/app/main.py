from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import init_db
from app.middleware.rate_limit import SlidingWindowRateLimiter
from app.routers import admin, auth, contact, module2, scholarships, student

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="2.0.0",
    description="Intelligent Multi-Agent Verified Scholarship Discovery, Eligibility, RAG & Application Tracking Platform.",
    lifespan=lifespan,
)

app.add_middleware(SlidingWindowRateLimiter)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(student.router)
app.include_router(scholarships.router)
app.include_router(module2.router)
app.include_router(admin.router)
app.include_router(contact.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "ai_configured": settings.gemini_configured,
        "web_search_configured": settings.tavily_configured,
    }
