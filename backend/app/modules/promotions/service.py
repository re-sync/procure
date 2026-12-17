import logging
from typing import List, Optional, Tuple
from fastapi import HTTPException, status
from sqlmodel import Session, select

from app.common.ai_client import AIServiceError, ai_service_enabled, call_ai_service
from app.config import get_settings
from app.dependencies import CurrentSeller
from app.models.entities import Product, Promotion, Store
from app.models.enums import PromoChannel
from app.modules.promotions.schemas import (
    PromoGenerateRequest,
    PromoGenerateResponse,
)

logger = logging.getLogger(__name__)

# Nilai `source` di respons ke frontend
SOURCE_AI_MODEL = "AI_MODEL"  # teks dibuat model di layanan AI
SOURCE_AI_TEMPLATE = "AI_TEMPLATE"  # layanan AI menjawab, tapi memakai template-nya sendiri
SOURCE_FALLBACK = "RULE_BASED_FALLBACK"  # layanan AI tidak terpakai; template di backend

AI_CHANNEL = {
    PromoChannel.WHATSAPP_STATUS: "whatsapp_status",
    PromoChannel.INSTAGRAM_CAPTION: "instagram_caption",
}
MAX_STORE_PRODUCTS = 5  # promo tingkat toko: kirim beberapa menu aktif sebagai konteks


def _format_price(price: int) -> str:
    """Format integer price into Indonesian Rupiah string (e.g. Rp18.000)."""
    return f"Rp{price:,}".replace(",", ".")


def _rule_based_fallback(
    store: Store,
    product: Optional[Product],
    channel: PromoChannel,
    custom_note: Optional[str],
) -> str:
    """Generate deterministic, attractive promotion copy without external API dependencies."""
    note_part = f"💡 Catatan: {custom_note}\n\n" if custom_note else ""

    if product:
        formatted_price = _format_price(product.price)
        taste_info = product.taste_profile if product.taste_profile else "lezat dan menggugah selera"

        if channel == PromoChannel.WHATSAPP_STATUS:
            return (
                f"🔥 Promo Spesial {store.name}! 🔥\n\n"
                f"Nikmati {product.name} dengan rasa {taste_info}! "
                f"Hanya seharga {formatted_price}.\n\n"
                f"{note_part}"
                f"📲 Yuk buruan pesan sekarang via WhatsApp sebelum kehabisan! ✨"
            )
        else:  # INSTAGRAM_CAPTION
            category_tag = product.category.lower().replace(" ", "")
            hashtags = f"#pizzagaza #kulinerjogja #frozenfood #{category_tag} #makanenak"
            return (
                f"Lagi pengen yang istimewa dan bikin nagih? Cobain sensasi lezat dari {product.name}! 🤤✨\n\n"
                f"Dibuat dengan bahan pilihan terbaik untuk menghadirkan cita rasa {taste_info} yang otentik di setiap sajian.\n\n"
                f"💰 Harga Spesial: {formatted_price}\n"
                f"{note_part}"
                f"👉 Langsung amankan pesananmu sekarang lewat link di bio atau kontak kami!\n\n"
                f"{hashtags}"
            )
    else:
        if channel == PromoChannel.WHATSAPP_STATUS:
            return (
                f"🎉 Halo semuanya dari {store.name}! 🎉\n\n"
                f"Temukan berbagai pilihan menu kuliner terbaik dan terlezat untuk menemani hari-harimu!\n\n"
                f"{note_part}"
                f"📲 Yuk cek katalog dan order sekarang langsung via WhatsApp! 🍕✨"
            )
        else:  # INSTAGRAM_CAPTION
            hashtags = "#pizzagaza #kulinerjogja #frozenfood #kulinerindonesia #makanenak"
            return (
                f"Sedang mencari hidangan lezat dan berkualitas? {store.name} siap menyajikan yang terbaik untuk kamu! 🌟🍽️\n\n"
                f"Semua menu kami dibuat dengan resep otentik dan bahan berkualitas tinggi, cocok dinikmati bersama keluarga tercinta.\n\n"
                f"{note_part}"
                f"👉 Kunjungi profil kami dan order sekarang via tautan di bio!\n\n"
                f"{hashtags}"
            )


def _promo_product(p: Product) -> dict:
    # Hanya field yang dibutuhkan; batas panjang mengikuti skema layanan AI agar tidak ditolak (422).
    return {
        "name": p.name[:128],
        "price": p.price,
        "description": (p.description or "")[:500] or None,
        "category": p.category,
    }


def _call_ai_service(
    store: Store,
    products: List[Product],
    channel: PromoChannel,
    custom_note: Optional[str],
    style: str = "santai",
) -> Optional[Tuple[str, str, List[str]]]:
    """Minta teks promosi ke layanan AI (POST /v1/promo).

    Mengembalikan (teks, source, warnings), atau None bila layanan AI tidak diatur, gagal,
    atau jawabannya tidak sesuai kontrak. None berarti pemanggil memakai template backend.
    """
    if not ai_service_enabled() or not products:
        return None

    payload = {
        "products": [_promo_product(p) for p in products],
        "channel": AI_CHANNEL[channel],
        "style": style,
        "custom_note": custom_note or None,
        "store_name": store.name[:100],
    }
    try:
        data = call_ai_service("/v1/promo", payload, get_settings().AI_PROMO_TIMEOUT_S)
    except AIServiceError as exc:
        logger.warning("Layanan AI promosi tidak tersedia (%s), memakai template backend", exc)
        return None

    text, source, warnings = data.get("text"), data.get("source"), data.get("warnings", [])
    if not isinstance(text, str) or not text.strip() or source not in ("gemini", "template"):
        logger.warning("Respons layanan AI promosi tidak sesuai kontrak, memakai template backend")
        return None
    if not isinstance(warnings, list):
        warnings = []
    warnings = [str(w)[:300] for w in warnings[:10]]
    return text.strip(), (SOURCE_AI_MODEL if source == "gemini" else SOURCE_AI_TEMPLATE), warnings


def _validate_and_sanitize_catalog_data(
    text: str,
    product: Optional[Product],
) -> str:
    """Ensure catalog exact menu name and price exist in generated output to avoid LLM hallucinations."""
    if not product:
        return text

    formatted_price = _format_price(product.price)
    text_clean = text.strip()
    has_name = product.name.lower() in text_clean.lower()
    dot_price = f"{product.price:,}".replace(",", ".")
    has_price = (
        str(product.price) in text_clean
        or formatted_price in text_clean
        or dot_price in text_clean
    )

    if not has_name or not has_price:
        text_clean += f"\n\n📌 Menu: {product.name} | Harga: {formatted_price}"

    return text_clean


def generate_promotion_text(
    session: Session,
    current_seller: CurrentSeller,
    req: PromoGenerateRequest,
) -> PromoGenerateResponse:
    # 1. Multi-tenant isolation verification
    if req.store_id != current_seller.store_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Store ID does not match seller store",
        )

    store = session.get(Store, req.store_id)
    if not store:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Store not found",
        )

    # 2. Product validation if specified
    product: Optional[Product] = None
    if req.product_id:
        product = session.get(Product, req.product_id)
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Product not found",
            )
        if product.store_id != current_seller.store_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Product does not belong to this store",
            )
        if not product.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Product is not active",
            )

    # 3. Produk yang dipromosikan: satu produk, atau beberapa menu aktif untuk promo tingkat toko
    if product:
        promo_products = [product]
    else:
        promo_products = list(
            session.exec(
                select(Product)
                .where(Product.store_id == store.id)
                .where(Product.is_active == True)
                .order_by(Product.created_at.desc())
                .limit(MAX_STORE_PRODUCTS)
            ).all()
        )

    # 4. Layanan AI dulu; bila tidak tersedia, template backend (tanpa layanan eksternal)
    warnings: List[str] = []
    ai_result = _call_ai_service(store, promo_products, req.channel, req.custom_note, req.style)
    if ai_result:
        generated_text, source, warnings = ai_result
        # Pengaman: nama dan harga dari katalog wajib ada, apa pun yang ditulis model
        final_text = _validate_and_sanitize_catalog_data(generated_text, product)
    else:
        source = SOURCE_FALLBACK
        final_text = _rule_based_fallback(store, product, req.channel, req.custom_note)

    # 5. Persist promotion to DB
    promotion = Promotion(
        store_id=req.store_id,
        product_id=req.product_id,
        channel=req.channel,
        generated_text=final_text,
    )
    session.add(promotion)
    session.commit()
    session.refresh(promotion)

    return PromoGenerateResponse(
        id=promotion.id,
        store_id=promotion.store_id,
        product_id=promotion.product_id,
        channel=promotion.channel,
        generated_text=promotion.generated_text,
        source=source,
        warnings=warnings,
        created_at=promotion.created_at,
    )


def get_promo_history(
    session: Session,
    store_id: str,
) -> List[Promotion]:
    """Retrieve promotion history for a store ordered by created_at DESC."""
    return list(
        session.exec(
            select(Promotion)
            .where(Promotion.store_id == store_id)
            .order_by(Promotion.created_at.desc())
        ).all()
    )
