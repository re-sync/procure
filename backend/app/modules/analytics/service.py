from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional
from sqlalchemy import func
from sqlmodel import Session, select

from app.models.entities import Order, OrderItem
from app.models.enums import OrderStatus
from app.modules.analytics.schemas import (
    BusyHourItem,
    SalesTrendItem,
    SellerSummaryResponse,
)


def get_seller_summary(session: Session, store_id: str) -> SellerSummaryResponse:
    """
    Agregasi data analitik performa toko seller:
    1. Isolasi ketat berbasis store_id.
    2. Total omzet dihitung HANYA dari pesanan valid (status bukan DITOLAK).
    3. Distribusi jam ramai transaksi (0-23).
    4. Tren omzet dan jumlah pesanan 7 hari terakhir.
    5. Menu terlaris dan insight bisnis kontekstual.
    """
    # 1. Ambil seluruh pesanan untuk toko ini
    orders_stmt = select(Order).where(Order.store_id == store_id)
    all_orders: List[Order] = list(session.exec(orders_stmt).all())

    total_orders = len(all_orders)
    pending_orders = sum(1 for o in all_orders if o.status == OrderStatus.MENUNGGU_KONFIRMASI)
    completed_orders = sum(1 for o in all_orders if o.status == OrderStatus.SELESAI)
    rejected_orders = sum(1 for o in all_orders if o.status == OrderStatus.DITOLAK)

    rejection_rate = (
        round((rejected_orders / total_orders * 100.0), 1) if total_orders > 0 else 0.0
    )

    # 2. Pesanan valid (bukan DITOLAK) untuk perhitungan omzet dan tren penjualan
    valid_orders = [o for o in all_orders if o.status != OrderStatus.DITOLAK]
    total_revenue = sum(o.total_amount for o in valid_orders)

    # 3. Distribusi jam pesanan (0-23)
    hour_counts: Dict[int, int] = {h: 0 for h in range(24)}
    for o in all_orders:
        hour_counts[o.created_at.hour] += 1

    busy_hours_distribution = [
        BusyHourItem(hour=h, count=hour_counts[h]) for h in range(24)
    ]

    # 4. Tren 7 hari penjualan (rolling 7 days: hari ini dan 6 hari ke belakang)
    today = datetime.now(timezone.utc).date()
    dates_7d = [(today - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(6, -1, -1)]
    daily_stats = {d: {"sales": 0, "orders_count": 0} for d in dates_7d}

    for o in valid_orders:
        d_str = o.created_at.strftime("%Y-%m-%d")
        if d_str in daily_stats:
            daily_stats[d_str]["sales"] += o.total_amount
            daily_stats[d_str]["orders_count"] += 1

    sales_trend_7d = [
        SalesTrendItem(
            date=d,
            sales=daily_stats[d]["sales"],
            orders_count=daily_stats[d]["orders_count"],
        )
        for d in dates_7d
    ]

    # 5. Menu terlaris (agregasi order_items pada pesanan valid milik store ini)
    item_stmt = (
        select(OrderItem.product_name, func.sum(OrderItem.quantity).label("total_qty"))
        .join(Order, OrderItem.order_id == Order.id)
        .where(Order.store_id == store_id)
        .where(Order.status != OrderStatus.DITOLAK)
        .group_by(OrderItem.product_name)
        .order_by(func.sum(OrderItem.quantity).desc())
    )
    top_row = session.exec(item_stmt).first()
    top_selling_product: Optional[str] = top_row[0] if top_row else None

    # 6. Actionable Business Insight kontekstual
    if total_orders == 0:
        actionable_insight = (
            "Belum ada pesanan masuk. Bagikan link etalase toko dan buat materi promosi AI "
            "untuk menarik pelanggan pertama Anda!"
        )
    elif rejection_rate > 20.0:
        actionable_insight = (
            f"Tingkat penolakan pesanan cukup tinggi ({rejection_rate}%). "
            "Periksa ketersediaan stok atau kapasitas operasional toko Anda."
        )
    else:
        peak_hour = max(hour_counts, key=hour_counts.get)
        if hour_counts[peak_hour] > 0:
            next_hour = (peak_hour + 2) % 24
            actionable_insight = (
                f"Puncak pesanan berada pada jam {peak_hour:02d}:00 - {next_hour:02d}:00. "
                "Siapkan stok ekstra pada jam tersebut."
            )
        elif top_selling_product:
            actionable_insight = (
                f"Menu terlaris toko Anda adalah {top_selling_product}. "
                "Pertahankan ketersediaan bahan baku!"
            )
        else:
            actionable_insight = "Pertahankan performa toko Anda dan pantau pesanan yang masuk secara berkala."

    return SellerSummaryResponse(
        total_revenue=total_revenue,
        total_orders=total_orders,
        pending_orders=pending_orders,
        completed_orders=completed_orders,
        rejection_rate=rejection_rate,
        top_selling_product=top_selling_product,
        sales_trend_7d=sales_trend_7d,
        busy_hours_distribution=busy_hours_distribution,
        actionable_insight=actionable_insight,
    )
