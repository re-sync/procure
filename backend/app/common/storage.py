from pathlib import Path
import httpx
from fastapi import HTTPException, status

from app.config import get_settings

LOCAL_PRODUCTS_UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads" / "products"


def upload_product_image_bytes(
    data: bytes,
    filename: str,
    content_type: str = "image/webp",
) -> str:
    """Upload image to Supabase Storage when configured, otherwise save locally."""
    settings = get_settings()
    supabase_url = (settings.SUPABASE_URL or "").strip().rstrip("/")
    service_key = (settings.SUPABASE_SERVICE_ROLE_KEY or "").strip()
    bucket = (settings.SUPABASE_STORAGE_BUCKET or "products").strip() or "products"

    if supabase_url and service_key:
        object_path = f"products/{filename}"
        upload_url = f"{supabase_url}/storage/v1/object/{bucket}/{object_path}"
        try:
            resp = httpx.post(
                upload_url,
                content=data,
                headers={
                    "Authorization": f"Bearer {service_key}",
                    "apikey": service_key,
                    "Content-Type": content_type,
                    "x-upsert": "true",
                },
                timeout=15.0,
            )
        except httpx.HTTPError:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Gagal menghubungi layanan penyimpanan gambar.",
            )

        if resp.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Gagal mengunggah gambar ke storage.",
            )

        return f"{supabase_url}/storage/v1/object/public/{bucket}/{object_path}"

    LOCAL_PRODUCTS_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    (LOCAL_PRODUCTS_UPLOAD_DIR / filename).write_bytes(data)
    return f"/uploads/products/{filename}"
