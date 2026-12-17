"""Verifikasi email seller lewat tautan.

Alur:
1. issue_and_send(): buat token acak (32 byte), simpan HASH-nya saja, kirim tautan berisi token asli.
2. Seller membuka /verify-email?token=..., halaman itu mengirim POST /auth/verify-email.
3. verify_email_token(): cocokkan hash, cek belum dipakai dan belum kedaluwarsa, tandai user terverifikasi.

Toko milik seller yang belum terverifikasi tidak tampil ke pembeli (lihat store_is_public),
tapi hanya bila EMAIL_VERIFICATION_ENABLED=true.
"""
import hashlib
import html
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlmodel import Session, delete, select

from app.common.email import send_email
from app.config import get_settings
from app.models.entities import EmailVerificationToken, Store, User

RESEND_COOLDOWN_SECONDS = 60


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _as_aware(dt: datetime) -> datetime:
    # SQLite mengembalikan datetime tanpa zona waktu; anggap UTC supaya perbandingan konsisten.
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def is_verification_enabled() -> bool:
    return get_settings().EMAIL_VERIFICATION_ENABLED


def store_is_public(session: Session, store: Store) -> bool:
    """Toko boleh dilihat dan dipesan pembeli? Selalu True bila fitur verifikasi dimatikan."""
    if not is_verification_enabled():
        return True
    owner = session.get(User, store.user_id)
    return bool(owner and owner.email_verified_at)


_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]


def _sent_at_wib() -> str:
    t = datetime.now(timezone(timedelta(hours=7)))
    return f"{t.day} {_BULAN[t.month - 1]} {t.year}, {t:%H.%M} WIB"


def _build_email(user: User, link: str) -> tuple[str, str, str]:
    name = html.escape(user.full_name or "")
    # Gmail menggabungkan email bersubjek sama jadi satu thread dan menyembunyikan bagian yang
    # identik dengan email sebelumnya di balik tombol "...". Waktu kirim + penanda acak di akhir
    # membuat tiap email unik, sehingga tombol verifikasi tidak ikut disembunyikan.
    sent_at = _sent_at_wib()
    unique = secrets.token_hex(6)
    safe_link = html.escape(link, quote=True)
    settings = get_settings()
    ttl = settings.EMAIL_VERIFY_TOKEN_TTL_HOURS
    header_src = html.escape(f"{settings.PUBLIC_APP_URL.rstrip('/')}/email/verify-header.jpg", quote=True)
    subject = "Verifikasi email tokomu di By"
    text = (
        f"Halo {user.full_name},\n\n"
        f"Klik tautan ini untuk memverifikasi email dan mengaktifkan tokomu di By:\n{link}\n\n"
        f"Tautan berlaku {ttl} jam dan hanya bisa dipakai sekali.\n"
        "Kalau kamu tidak mendaftar di By, abaikan email ini.\n"
        f"Dikirim {sent_at}.\n"
    )
    body = f"""<!doctype html>
<html><body style="margin:0;padding:24px 12px;background:#FAF7F0;font-family:Inter,Arial,sans-serif;color:#1C1A17">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #DED6C1;border-radius:16px;overflow:hidden">
    <img src="{header_src}" width="600" alt="Verifikasi email tokomu di By" style="display:block;width:100%;max-width:600px;height:auto;border:0">
    <div style="padding:28px">
    <p style="margin:0 0 16px;font-size:15px">Halo {name},</p>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.5">Klik tombol di bawah untuk memverifikasi email dan mengaktifkan tokomu di By.</p>
    <p style="margin:0 0 24px"><a href="{safe_link}" style="display:inline-block;background:#1C1A17;color:#FAF7F0;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600;font-size:14px">Verifikasi email</a></p>
    <p style="margin:0 0 8px;font-size:12px;color:#6E685F">Tautan berlaku {ttl} jam dan hanya bisa dipakai sekali.</p>
    <p style="margin:0 0 8px;font-size:12px;color:#6E685F">Kalau kamu tidak mendaftar di By, abaikan email ini.</p>
    <p style="margin:0;font-size:11px;color:#9C968B">Dikirim {sent_at}</p>
    </div>
  </div>
  <div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#FAF7F0">ref {unique}</div>
</body></html>"""
    return subject, body, text


def issue_and_send(session: Session, user: User) -> bool:
    """Buat token baru (menghapus token lama yang belum dipakai) lalu kirim email. True = email terkirim."""
    settings = get_settings()
    token = secrets.token_urlsafe(32)
    session.exec(
        delete(EmailVerificationToken).where(
            EmailVerificationToken.user_id == user.id,
            EmailVerificationToken.used_at.is_(None),
        )
    )
    session.add(
        EmailVerificationToken(
            user_id=user.id,
            token_hash=_hash(token),
            expires_at=_now() + timedelta(hours=settings.EMAIL_VERIFY_TOKEN_TTL_HOURS),
        )
    )
    session.commit()

    link = f"{settings.PUBLIC_APP_URL.rstrip('/')}/verify-email?token={token}"
    subject, body, text = _build_email(user, link)
    return send_email(user.email, user.full_name, subject, body, text)


def resend_for_user(session: Session, user: User) -> bool:
    """Kirim ulang tautan, dengan jeda minimal antarpengiriman per akun."""
    if user.email_verified_at:
        return True
    latest: Optional[EmailVerificationToken] = session.exec(
        select(EmailVerificationToken)
        .where(EmailVerificationToken.user_id == user.id)
        .order_by(EmailVerificationToken.created_at.desc())
    ).first()
    if latest and (_now() - _as_aware(latest.created_at)).total_seconds() < RESEND_COOLDOWN_SECONDS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Tunggu sebentar sebelum meminta email verifikasi lagi.",
        )
    return issue_and_send(session, user)


def verify_email_token(session: Session, token: str) -> User:
    invalid = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Tautan verifikasi tidak valid atau sudah kedaluwarsa.",
    )
    if not token or len(token) > 128:
        raise invalid
    record = session.exec(
        select(EmailVerificationToken).where(EmailVerificationToken.token_hash == _hash(token))
    ).first()
    if not record or record.used_at is not None or _as_aware(record.expires_at) < _now():
        raise invalid

    user = session.get(User, record.user_id)
    if not user:
        raise invalid
    now = _now()
    record.used_at = now
    if not user.email_verified_at:
        user.email_verified_at = now
    session.add(record)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user
