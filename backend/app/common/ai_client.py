"""Klien HTTP ke layanan AI (folder ai-service).

Backend memanggil layanan AI lewat URL publiknya (AI_SERVICE_URL) dengan header X-API-Key.
Semua kegagalan (timeout, layanan tidur di Render, 4xx/5xx, respons rusak) dijadikan AIServiceError,
supaya pemanggil cukup menangkap satu jenis error lalu memakai fallback.
"""
import logging
from typing import Any, Dict

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

MAX_RESPONSE_BYTES = 256 * 1024  # respons layanan AI jauh lebih kecil dari ini; lebih besar = anomali


class AIServiceError(Exception):
    """Layanan AI tidak bisa dipakai untuk permintaan ini; pemanggil harus memakai fallback."""


def ai_service_enabled() -> bool:
    return bool(get_settings().AI_SERVICE_URL.strip())


def call_ai_service(path: str, payload: Dict[str, Any], timeout_s: float) -> Dict[str, Any]:
    settings = get_settings()
    base = settings.AI_SERVICE_URL.strip().rstrip("/")
    if not base:
        raise AIServiceError("AI_SERVICE_URL belum diatur")

    headers = {"Content-Type": "application/json"}
    if settings.AI_SERVICE_KEY:
        headers["X-API-Key"] = settings.AI_SERVICE_KEY

    try:
        resp = httpx.post(f"{base}{path}", json=payload, headers=headers, timeout=timeout_s)
    except httpx.TimeoutException as exc:
        raise AIServiceError(f"timeout setelah {timeout_s}s") from exc
    except httpx.HTTPError as exc:
        raise AIServiceError(f"gagal terhubung: {exc.__class__.__name__}") from exc

    if resp.status_code != 200:
        # Isi respons tidak di-log: bisa memuat data yang tidak perlu ada di log.
        raise AIServiceError(f"status {resp.status_code} dari {path}")
    if len(resp.content) > MAX_RESPONSE_BYTES:
        raise AIServiceError("respons terlalu besar")
    try:
        data = resp.json()
    except ValueError as exc:
        raise AIServiceError("respons bukan JSON") from exc
    if not isinstance(data, dict):
        raise AIServiceError("respons bukan objek JSON")
    return data
