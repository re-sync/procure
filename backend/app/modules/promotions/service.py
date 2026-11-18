import logging
from typing import List, Optional
from fastapi import HTTPException, status
from google import genai
from sqlmodel import Session, select

from app.config import get_settings
from app.dependencies import CurrentSeller
from app.models.entities import Product, Promotion, Store
from app.models.enums import PromoChannel
from app.modules.promotions.schemas import (
    PromoGenerateRequest,
    PromoGenerateResponse,
)

logger = logging.getLogger(__name__)
settings = get_settings()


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


def _call_gemini_api(prompt: str) -> Optional[str]:
    """Call Google Gemini API using google-genai SDK, returning generated text or None on failure."""
    api_key = settings.GEMINI_API_KEY
    if not api_key or not api_key.strip():
        return None

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
        )
        if response and getattr(response, "text", None):
            text = response.text.strip()
            if text:
                return text
        return None
    except Exception as e:
        logger.warning("Gemini API call failed (%s). Falling back to rule-based copy.", e)
        return None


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

    # 3. Build Prompt for Gemini LLM
    formatted_price = _format_price(product.price) if product else ""
    channel_name = (
        "WhatsApp Status"
        if req.channel == PromoChannel.WHATSAPP_STATUS
        else "Instagram Caption"
    )

    prompt = (
        f"Kamu adalah copywriter profesional Indonesia untuk UMKM kuliner.\n"
        f"Tugasmu membuat teks promosi yang menarik, santai, persuasif, dan menggugah selera untuk channel: {channel_name}.\n\n"
        f"Aturan Wajib:\n"
        f"1. Gunakan Bahasa Indonesia yang natural, ramah, dan memikat.\n"
        f"2. Jika ada nama produk dan harga, WAJIB menyertakan nama menu persis \"{product.name if product else ''}\" dan harga persis \"{formatted_price}\".\n"
        f"3. Jangan mengubah atau mengarang harga lain selain harga di katalog database.\n"
        f"4. Format sesuai channel:\n"
        f"   - WhatsApp Status: Singkat, padat, persuasif, emoji menarik, to-the-point, ada Call to Action (CTA) ke WhatsApp.\n"
        f"   - Instagram Caption: Engaging storytelling/narrative, menonjolkan kelezatan rasa, ada Call to Action (CTA), dan sertakan hashtag relevan (#pizzagaza #kulinerjogja #frozenfood, dll).\n\n"
        f"Detail Toko & Menu:\n"
        f"- Nama Toko: {store.name}\n"
    )
    if product:
        prompt += (
            f"- Nama Menu: {product.name}\n"
            f"- Kategori: {product.category}\n"
            f"- Harga: {formatted_price}\n"
            f"- Karakter Rasa: {product.taste_profile or 'Lezat'}\n"
            f"- Bahan Utama: {product.main_ingredients or '-'}\n"
            f"- Deskripsi: {product.description or '-'}\n"
        )
    if req.custom_note:
        prompt += f"- Catatan Tambahan Penjual: {req.custom_note}\n"

    prompt += "\nKeluarkan hanya teks promosi siap pakai tanpa kata pengantar atau catatan tambahan."

    # 4. Attempt Gemini LLM, fallback on failure or empty key
    generated_text = _call_gemini_api(prompt)
    if generated_text:
        source = "GEMINI_LLM"
        final_text = _validate_and_sanitize_catalog_data(generated_text, product)
    else:
        source = "RULE_BASED_FALLBACK"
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
