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
    # Verifikasi email seller. Mati secara default, supaya pendaftaran tetap berjalan seperti biasa
    # sampai pengiriman email (Brevo + DNS domain) sudah dites di server.
    EMAIL_VERIFICATION_ENABLED: bool = False
    EMAIL_VERIFY_TOKEN_TTL_HOURS: int = 24
    BREVO_API_KEY: str = ""
    EMAIL_FROM_ADDRESS: str = "no-reply@pakaiby.com"
    EMAIL_FROM_NAME: str = "By"
    # Alamat situs untuk tautan di email, tanpa garis miring di akhir
    PUBLIC_APP_URL: str = "http://localhost:5173"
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
        if self.EMAIL_VERIFICATION_ENABLED:
            if not self.BREVO_API_KEY:
                problems.append("BREVO_API_KEY wajib diisi bila EMAIL_VERIFICATION_ENABLED=true")
            if not self.PUBLIC_APP_URL.startswith("https://"):
                problems.append("PUBLIC_APP_URL harus memakai https:// bila verifikasi email aktif")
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
