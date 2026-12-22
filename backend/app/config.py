from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    APP_NAME: str = "Scholarship Eligibility Discovery Agent"
    APP_ENV: str = "development"
    DEBUG: bool = True

    DATABASE_URL: str = "sqlite:///./scholarship_agent.db"

    JWT_SECRET_KEY: str = "change-this-secret-in-environment-variables"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Module 2 AI, Search, RAG, OCR & Security Configuration
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    GEMINI_EMBEDDING_MODEL: str = "models/text-embedding-004"
    TAVILY_API_KEY: str = ""

    CHROMA_PERSIST_DIR: str = str(BACKEND_ROOT / "storage" / "chroma_db")
    UPLOAD_STORAGE_DIR: str = str(BACKEND_ROOT / "storage" / "uploads")
    MAX_UPLOAD_SIZE_MB: int = 5
    TESSERACT_CMD: str = ""

    RATE_LIMIT_REQUESTS_PER_MINUTE: int = 120
    AGENT_MAX_STEPS: int = 12
    AGENT_MAX_RETRIES: int = 2

    # SMTP / OTP Configuration
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_FROM_NAME: str = "Scholarship Discovery Agent"
    OTP_EXPIRE_MINUTES: int = 10
    OTP_MAX_ATTEMPTS: int = 5

    SEED_ADMIN_EMAIL: str = ""
    SEED_ADMIN_NAME: str = "Platform Administrator"
    SEED_ADMIN_PASSWORD: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def gemini_configured(self) -> bool:
        return bool(self.GEMINI_API_KEY and self.GEMINI_API_KEY.strip())

    @property
    def tavily_configured(self) -> bool:
        return bool(self.TAVILY_API_KEY and self.TAVILY_API_KEY.strip())

    @property
    def smtp_configured(self) -> bool:
        return bool(self.SMTP_USER and self.SMTP_USER.strip() and self.SMTP_PASSWORD and self.SMTP_PASSWORD.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
