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
    busy_hours_distribution: List[BusyHourItem] = Field(description="Distribusi jam pemesanan 0-23")
    actionable_insight: str = Field(description="Insight bisnis kontekstual untuk penjual")
