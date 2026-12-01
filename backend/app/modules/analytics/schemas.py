from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class SalesTrendItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date: str = Field(description="Tanggal penjualan format YYYY-MM-DD")
    sales: int = Field(description="Total nominal omzet pesanan valid")
    orders_count: int = Field(description="Jumlah pesanan valid")


class BusyHourItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    hour: int = Field(description="Jam transaksi (0-23)")
    count: int = Field(description="Jumlah pesanan pada jam tersebut")


class SellerSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_revenue: int = Field(description="Total omzet pesanan valid (status bukan DITOLAK)")
    total_orders: int = Field(description="Total seluruh pesanan masuk")
    pending_orders: int = Field(description="Jumlah pesanan menunggu konfirmasi")
    completed_orders: int = Field(description="Jumlah pesanan selesai")
    rejection_rate: float = Field(description="Persentase pesanan ditolak (0-100)")
    top_selling_product: Optional[str] = Field(default=None, description="Nama menu terlaris")
    sales_trend_7d: List[SalesTrendItem] = Field(description="Tren penjualan 7 hari terakhir")
    busy_hours_distribution: List[BusyHourItem] = Field(description="Distribusi jam pesanan valid (bukan DITOLAK) 0-23")
    actionable_insight: str = Field(description="Insight bisnis kontekstual untuk penjual")


# --- Task 14 Deep-Dive Analytics Schemas ---

class BasketCooccurrenceItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_a_id: str = Field(description="ID produk pertama")
    product_a_name: str = Field(description="Nama produk pertama")
    product_b_id: str = Field(description="ID produk kedua")
    product_b_name: str = Field(description="Nama produk kedua")
    pair_count: int = Field(description="Jumlah kemunculan bersamaan dalam satu pesanan")
    meets_combo_threshold: bool = Field(
        description="True bila pasangan dipesan bersama minimal 3 kali (layak disarankan sebagai paket combo)"
    )
    bundle_suggestion: str = Field(description="Saran promo paket combo/bundling UMKM, atau keterangan bukti lemah")


class HeatmapCell(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    day_of_week: str = Field(description="Hari dalam minggu (Senin..Minggu)")
    time_slot: str = Field(description="Blok waktu pesanan (Pagi, Siang, Sore, Malam, Dini Hari)")
    order_count: int = Field(description="Jumlah pesanan pada sel hari dan waktu tersebut")


class ModelMetricItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    model_name: str = Field(description="Nama model rekomendasi AI")
    precision_at_2: float = Field(description="Presisi pada Top-2 rekomendasi (0.0 - 1.0)")
    precision_at_4: float = Field(description="Presisi pada Top-4 rekomendasi (0.0 - 1.0)")
    hit_rate: float = Field(description="Hit Rate rekomendasi (0.0 - 1.0)")


class SellerDeepDiveResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    store_id: str = Field(description="ID toko seller")
    heatmap: List[HeatmapCell] = Field(description="Matriks sebaran pesanan berdasarkan hari dan blok waktu")
    basket_cooccurrence: List[BasketCooccurrenceItem] = Field(description="Pasangan produk yang sering dibeli bersamaan")
    recommendation_metrics: List[ModelMetricItem] = Field(description="Evaluasi metrik presisi model rekomendasi")
