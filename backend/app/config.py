from functools import lru_cache
from typing import List
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Committed to the repo, so it is public. Only acceptable for local development.
DEV_JWT_SECRET = "supersecretjwtkeyforprocuracapstone2026"


class Settings(BaseSettings):
    ENVIRONMENT: str = "development"
    DATABASE_URL: str = "sqlite:///./procura.db"
    JWT_SECRET: str = DEV_JWT_SECRET
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    # Layanan AI (folder ai-service). Kosong = backend memakai fallback lokal (development/test).
    AI_SERVICE_URL: str = ""
    AI_SERVICE_KEY: str = ""
    AI_RECOMMEND_TIMEOUT_S: float = 2.0
    AI_PROMO_TIMEOUT_S: float = 20.0
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_STORAGE_BUCKET: str = "products"
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://localhost:4173",
    ]

    @model_validator(mode="after")
    def _refuse_unsafe_production(self) -> "Settings":
        # Fail at startup instead of running with settings that let anyone forge logins or call the AI service.
        if self.ENVIRONMENT.lower() != "production":
            return self
        problems = []
        if self.JWT_SECRET == DEV_JWT_SECRET or len(self.JWT_SECRET) < 32:
            problems.append("JWT_SECRET harus diisi string acak minimal 32 karakter (bukan nilai default)")
        if self.AI_SERVICE_URL:
            if not self.AI_SERVICE_URL.startswith("https://"):
                problems.append("AI_SERVICE_URL harus memakai https://")
            if len(self.AI_SERVICE_KEY) < 32:
                problems.append("AI_SERVICE_KEY wajib diisi (minimal 32 karakter) bila AI_SERVICE_URL diisi")
        if problems:
            raise ValueError("Konfigurasi production tidak aman: " + "; ".join(problems))
        return self

    model_config = SettingsConfigDict(
        env_file=(".env", "backend/.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache()
def get_settings() -> Settings:
    return Settings()
