import io
from pathlib import Path
from typing import Optional
import uuid
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from PIL import Image, ImageOps
from sqlmodel import Session

from app.common.storage import upload_product_image_bytes
from app.database import get_db
from app.dependencies import CurrentSeller, get_current_seller
from app.modules.products.schemas import (
    ProductCreate,
    ProductListResponse,
    ProductOut,
    ProductUpdate,
)
from app.modules.products.service import (
    create_product,
    delete_product,
    get_product_by_id,
    get_public_products,
    get_seller_products,
    update_product,
)

router = APIRouter()


# --- Public Endpoints ---


@router.get(
    "/stores/{slug}/products",
    response_model=ProductListResponse,
    status_code=status.HTTP_200_OK,
    summary="Get public products for a store",
)
def list_public_products(
    slug: str,
    category: Optional[str] = None,
    search: Optional[str] = None,
    session: Session = Depends(get_db),
) -> ProductListResponse:
    products = get_public_products(
        session=session,
        store_id_or_slug=slug,
        category=category,
        search=search,
        active_only=True,
    )
    return ProductListResponse(
        items=[ProductOut.model_validate(p) for p in products],
        total=len(products),
    )


# --- Seller Endpoints (Multi-Tenant Isolated) ---


@router.get(
    "/products",
    response_model=ProductListResponse,
    status_code=status.HTTP_200_OK,
    summary="List products for the authenticated seller's store",
)
def list_seller_products(
    category: Optional[str] = None,
    search: Optional[str] = None,
    current_seller: CurrentSeller = Depends(get_current_seller),
    session: Session = Depends(get_db),
) -> ProductListResponse:
    products = get_seller_products(
        session=session,
        store_id=current_seller.store_id,
        category=category,
        search=search,
    )
    return ProductListResponse(
        items=[ProductOut.model_validate(p) for p in products],
        total=len(products),
    )


@router.post(
    "/products/upload-image",
    status_code=status.HTTP_201_CREATED,
    summary="Upload product image for the authenticated seller",
)
async def upload_product_image(
    file: UploadFile = File(...),
    current_seller: CurrentSeller = Depends(get_current_seller),
) -> dict:
    allowed_types = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format file harus JPG, PNG, atau WEBP.",
        )

    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ukuran file maksimal 5MB.",
        )

    try:
        with Image.open(io.BytesIO(content)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode not in ("RGB", "RGBA"):
                img = img.convert("RGB")
            img.thumbnail((1200, 1200), Image.Resampling.LANCZOS)

            buf = io.BytesIO()
            img.save(buf, format="WEBP", quality=80, method=4)
            webp_bytes = buf.getvalue()
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File gambar tidak valid atau rusak.",
        )

    filename = f"{uuid.uuid4().hex}.webp"
    image_url = upload_product_image_bytes(webp_bytes, filename, content_type="image/webp")
    return {"image_url": image_url}


@router.post(
    "/products",
    response_model=ProductOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new product under the authenticated seller's store",
)
def create_seller_product(
    product_in: ProductCreate,
    current_seller: CurrentSeller = Depends(get_current_seller),
    session: Session = Depends(get_db),
) -> ProductOut:
    product = create_product(
        session=session,
        store_id=current_seller.store_id,
        product_data=product_in,
    )
    return ProductOut.model_validate(product)


@router.get(
    "/products/{product_id}",
    response_model=ProductOut,
    status_code=status.HTTP_200_OK,
    summary="Get product detail for the authenticated seller's store",
)
def get_seller_product(
    product_id: str,
    current_seller: CurrentSeller = Depends(get_current_seller),
    session: Session = Depends(get_db),
) -> ProductOut:
    product = get_product_by_id(
        session=session,
        store_id=current_seller.store_id,
        product_id=product_id,
    )
    return ProductOut.model_validate(product)


@router.put(
    "/products/{product_id}",
    response_model=ProductOut,
    status_code=status.HTTP_200_OK,
    summary="Update product under the authenticated seller's store",
)
def update_seller_product(
    product_id: str,
    update_data: ProductUpdate,
    current_seller: CurrentSeller = Depends(get_current_seller),
    session: Session = Depends(get_db),
) -> ProductOut:
    product = update_product(
        session=session,
        store_id=current_seller.store_id,
        product_id=product_id,
        update_data=update_data,
    )
    return ProductOut.model_validate(product)


@router.delete(
    "/products/{product_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete product under the authenticated seller's store",
)
def delete_seller_product(
    product_id: str,
    current_seller: CurrentSeller = Depends(get_current_seller),
    session: Session = Depends(get_db),
) -> dict:
    delete_product(
        session=session,
        store_id=current_seller.store_id,
        product_id=product_id,
    )
    return {"detail": "Product deleted successfully", "id": product_id}
