from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class SalesTrendItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date: str = Field(description="Tanggal penjualan (WIB) format YYYY-MM-DD")
    sales: int = Field(description="Omzet pesanan SELESAI pada tanggal tersebut")
    orders_count: int = Field(description="Jumlah pesanan valid")


class DailyTrendItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date: str = Field(description="Tanggal (WIB) format YYYY-MM-DD")
    sales: int = Field(description="Omzet pesanan SELESAI pada tanggal tersebut")
    orders_count: int = Field(description="Jumlah pesanan valid pada tanggal tersebut")
    is_today: bool = Field(description="True untuk hari ini (belum selesai, angkanya masih bisa bertambah)")


class StatusCountItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    status: str = Field(description="Status pesanan (MENUNGGU_KONFIRMASI, DIKONFIRMASI, SELESAI, DITOLAK)")
    count: int = Field(description="Jumlah pesanan dengan status tersebut")


class TopProductItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: str = Field(description="ID produk")
    product_name: str = Field(description="Nama produk")
    quantity: int = Field(description="Total porsi terjual pada pesanan valid periode")
    view_count: int = Field(description="Jumlah event VIEW produk pada periode")


class BusyHourItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    hour: int = Field(description="Jam transaksi dalam WIB (0-23)")
    count: int = Field(description="Jumlah pesanan pada jam tersebut")


class PeriodComparison(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    current_start: str = Field(description="Awal 7 hari penuh terakhir = 00.00 WIB tujuh tanggal sebelum hari ini, ditulis ISO 8601 UTC (inklusif)")
    current_end: str = Field(description="Akhir 7 hari penuh terakhir = 00.00 WIB hari ini (ISO 8601 UTC, eksklusif); tanggal terakhir yang dihitung = kemarin")
    previous_start: str = Field(description="Awal 7 hari sebelumnya = 00.00 WIB, ditulis ISO 8601 UTC (inklusif)")
    previous_end: str = Field(description="Akhir 7 hari sebelumnya = current_start (eksklusif)")
    current_revenue: int = Field(description="Omzet pesanan SELESAI 7 hari penuh terakhir (tanpa hari ini)")
    previous_revenue: int = Field(description="Omzet pesanan SELESAI 7 hari sebelumnya")
    revenue_change: int = Field(description="Selisih omzet: current_revenue - previous_revenue")
    current_valid_orders: int = Field(description="Jumlah pesanan valid 7 hari penuh terakhir (tanpa hari ini)")
    previous_valid_orders: int = Field(description="Jumlah pesanan valid 7 hari sebelumnya")
    valid_orders_change: int = Field(description="Selisih pesanan valid: current - previous")
    current_completed_orders: int = Field(description="Jumlah pesanan SELESAI 7 hari penuh terakhir (sumber current_revenue)")
    previous_completed_orders: int = Field(description="Jumlah pesanan SELESAI 7 hari sebelumnya (sumber previous_revenue)")


class LowPerformerItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: str = Field(description="ID produk")
    product_name: str = Field(description="Nama produk")
    quantity: int = Field(description="Total porsi terjual pada pesanan valid periode (0 bila belum terjual)")
    view_count: int = Field(description="Jumlah event VIEW produk pada periode")


class SellerSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_revenue: int = Field(description="Total omzet pesanan SELESAI; pesanan yang masih berjalan dan DITOLAK tidak dihitung")
    total_orders: int = Field(description="Total seluruh pesanan masuk")
    pending_orders: int = Field(description="Jumlah pesanan menunggu konfirmasi")
    completed_orders: int = Field(description="Jumlah pesanan selesai")
    rejection_rate: float = Field(description="Persentase pesanan ditolak (0-100)")
    top_selling_product: Optional[str] = Field(default=None, description="Nama menu terlaris")
    sales_trend_7d: List[SalesTrendItem] = Field(description="Tren penjualan 7 hari terakhir")
    busy_hours_distribution: List[BusyHourItem] = Field(description="Distribusi jam pesanan valid (bukan DITOLAK) 0-23, WIB")
    actionable_insight: str = Field(description="Insight bisnis kontekstual untuk penjual")
    period_comparison: PeriodComparison = Field(
        description="Pembanding 7 hari terakhir vs 7 hari sebelumnya, dihitung dari waktu sekarang (tidak terpengaruh filter days)"
    )
    low_performing_products: List[LowPerformerItem] = Field(
        description="Produk aktif di 20% penjualan terbawah toko (atau kategori terpilih) pada periode, terurut porsi naik lalu VIEW turun; kosong bila belum ada pesanan"
    )
    available_categories: List[str] = Field(
        description="Daftar kategori produk toko untuk pilihan filter kategori, dibaca dari data"
    )
    status_counts: List[StatusCountItem] = Field(
        default_factory=list,
        description="Jumlah pesanan per status (keempat status selalu ada, urutan tetap); ikut filter periode dan kategori",
    )
    top_products: List[TopProductItem] = Field(
        default_factory=list,
        description="Maksimal 3 produk terlaris (porsi pada pesanan valid), terurut porsi turun lalu nama; ikut filter periode dan kategori",
    )
    week_trend: List[DailyTrendItem] = Field(
        default_factory=list,
        description="8 tanggal WIB: 7 hari penuh sampai kemarin lalu hari ini (is_today); pesanan valid seluruh toko, tidak ikut filter",
    )
    first_order_date: Optional[str] = Field(
        default=None, description="Tanggal WIB (YYYY-MM-DD) pesanan valid paling awal pada periode terpilih"
    )
    last_order_date: Optional[str] = Field(
        default=None, description="Tanggal WIB (YYYY-MM-DD) pesanan valid paling akhir pada periode terpilih"
    )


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

    day_of_week: str = Field(description="Hari dalam minggu menurut WIB (Senin..Minggu)")
    time_slot: str = Field(description="Blok waktu pesanan menurut WIB (Pagi, Siang, Sore, Malam, Dini Hari)")
    order_count: int = Field(description="Jumlah pesanan pada sel hari dan waktu tersebut")


class ModelMetricItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    model_name: str = Field(description="Nama model rekomendasi AI")
    precision_at_2: float = Field(description="Presisi pada Top-2 rekomendasi (0.0 - 1.0)")
    precision_at_4: float = Field(description="Presisi pada Top-4 rekomendasi (0.0 - 1.0)")
    hit_rate: float = Field(description="Hit Rate rekomendasi (0.0 - 1.0)")
    n_sesi_uji: Optional[int] = Field(
        default=None, description="Jumlah sesi uji pada evaluasi offline (bila tersedia)"
    )


class SellerDeepDiveResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    store_id: str = Field(description="ID toko seller")
    heatmap: List[HeatmapCell] = Field(description="Matriks sebaran pesanan berdasarkan hari dan blok waktu")
    basket_cooccurrence: List[BasketCooccurrenceItem] = Field(description="Pasangan produk yang sering dibeli bersamaan")
    recommendation_metrics: List[ModelMetricItem] = Field(description="Evaluasi metrik presisi model rekomendasi")
