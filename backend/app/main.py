import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict
import joblib
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from app.common.logging import configure_logging
from app.config import get_settings
from app.modules.auth.router import router as auth_router
from app.modules.stores.router import router as stores_router
from app.modules.products.router import router as products_router
from app.modules.events.router import router as events_router
from app.modules.orders.router import router as orders_router
from app.modules.recommendations.router import router as recommendations_router
from app.modules.promotions.router import router as promotions_router
from app.modules.analytics.router import router as analytics_router

configure_logging()
logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load ML artifacts for recommendations if available
    artifacts: Dict[str, Any] = {
        "cosine_similarity": None,
        "svd_model": None,
    }
    artifacts_dir = Path(__file__).resolve().parent / "artifacts"
    cosine_file = artifacts_dir / "cosine_similarity.joblib"
    svd_file = artifacts_dir / "svd_model.joblib"

    if cosine_file.exists():
        try:
            artifacts["cosine_similarity"] = joblib.load(cosine_file)
            logger.info("Loaded recommendation artifact: %s", cosine_file)
        except Exception as e:
            logger.warning("Failed to load cosine_similarity artifact: %s", e)
    else:
        logger.info(
            "Cosine similarity artifact not found at %s. Graceful popularity fallback enabled.",
            cosine_file,
        )

    if svd_file.exists():
        try:
            artifacts["svd_model"] = joblib.load(svd_file)
            logger.info("Loaded recommendation artifact: %s", svd_file)
        except Exception as e:
            logger.warning("Failed to load svd_model artifact: %s", e)
    else:
        logger.info(
            "SVD model artifact not found at %s. Graceful popularity fallback enabled.",
            svd_file,
        )

    app.state.rec_artifacts = artifacts
    yield
    artifacts.clear()


app = FastAPI(
    title="Procura API",
    description="Multi-Seller Catalog and Order Management Backend",
    version="0.1.0",
    lifespan=lifespan,
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )

# CORS middleware allowing localhost and Vercel domains
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static uploads directory
uploads_dir = Path(__file__).resolve().parents[1] / "uploads"
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

# Include routers
app.include_router(auth_router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(stores_router, prefix="/api/v1/stores", tags=["stores"])
app.include_router(products_router, prefix="/api/v1", tags=["products"])
app.include_router(events_router, prefix="/api/v1/events", tags=["events"])
app.include_router(orders_router, prefix="/api/v1/orders", tags=["orders"])
app.include_router(recommendations_router, prefix="/api/v1/recommendations", tags=["recommendations"])
app.include_router(promotions_router, prefix="/api/v1/promotions", tags=["promotions"])
app.include_router(analytics_router, prefix="/api/v1/analytics", tags=["analytics"])


@app.get("/api/v1/health", tags=["Health"])
@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "procura-backend"}

