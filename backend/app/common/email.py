"""Pengiriman email transaksional lewat Brevo (HTTP API, tanpa SMTP).

Hanya satu fungsi publik: send_email(). Fungsi ini tidak pernah melempar error ke pemanggil,
supaya kegagalan email (kuota habis, DNS belum siap, jaringan) tidak menggagalkan pendaftaran.
Pemanggil cukup melihat nilai kembaliannya (True/False).
"""
import logging
from typing import Optional

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email"


def send_email(to_email: str, to_name: Optional[str], subject: str, html: str, text: str) -> bool:
    settings = get_settings()
    if not settings.BREVO_API_KEY:
        if settings.ENVIRONMENT.lower() == "production":
            logger.error("BREVO_API_KEY kosong; email ke %s tidak dikirim", to_email)
        else:
            # Lokal/dev: tanpa API key, isi email dicetak ke log supaya alurnya tetap bisa dites.
            logger.warning("[DEV] Email tidak dikirim (BREVO_API_KEY kosong). Ke: %s | %s\n%s", to_email, subject, text)
        return False

    payload = {
        "sender": {"name": settings.EMAIL_FROM_NAME, "email": settings.EMAIL_FROM_ADDRESS},
        "to": [{"email": to_email, **({"name": to_name} if to_name else {})}],
        "subject": subject,
        "htmlContent": html,
        "textContent": text,
    }
    try:
        resp = httpx.post(
            BREVO_SEND_URL,
            json=payload,
            headers={"api-key": settings.BREVO_API_KEY, "accept": "application/json"},
            timeout=10.0,
        )
    except httpx.HTTPError as exc:
        logger.warning("Gagal menghubungi Brevo: %s", exc.__class__.__name__)
        return False

    if resp.status_code >= 300:
        # Jangan log header/payload: isinya API key dan tautan verifikasi.
        logger.warning("Brevo menolak email (status %s): %s", resp.status_code, resp.text[:300])
        return False
    return True
