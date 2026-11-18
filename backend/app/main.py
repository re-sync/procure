from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.modules.auth.router import router as auth_router
from app.modules.stores.router import router as stores_router
from app.modules.products.router import router as products_router
from app.modules.events.router import router as events_router
from app.modules.orders.router import router as orders_router

settings = get_settings()

app = FastAPI(
    title="Procura API",
    description="Multi-Seller Catalog and Order Management Backend",
    version="0.1.0",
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

# Include routers
app.include_router(auth_router, prefix="/api/v1/auth", tags=["auth"])
app.include_router(stores_router, prefix="/api/v1/stores", tags=["stores"])
app.include_router(products_router, prefix="/api/v1", tags=["products"])
app.include_router(events_router, prefix="/api/v1/events", tags=["events"])
app.include_router(orders_router, prefix="/api/v1/orders", tags=["orders"])


@app.get("/api/v1/health", tags=["Health"])
@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "procura-backend"}

