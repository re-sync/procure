import json
import math
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from sqlalchemy import case, func
from sqlmodel import Session, select

from app.models.entities import EventInteraksi, Order, OrderItem, Product
from app.models.enums import EventType, OrderStatus
from app.modules.analytics.schemas import (
    BasketCooccurrenceItem,
    BusyHourItem,
    DailyTrendItem,
    HeatmapCell,
    LowPerformerItem,
    ModelMetricItem,
    PeriodComparison,
    SalesTrendItem,
    SellerDeepDiveResponse,
    SellerSummaryResponse,
    StatusCountItem,
    TopProductItem,
)

DAYS_OF_WEEK = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
TIME_SLOTS = ["Pagi", "Siang", "Sore", "Malam", "Dini Hari"]
STATUS_ORDER = [
    OrderStatus.MENUNGGU_KONFIRMASI,
    OrderStatus.DIKONFIRMASI,
    OrderStatus.SELESAI,
    OrderStatus.DITOLAK,
]
TOP_PRODUCTS_LIMIT = 3

# Zona waktu analitik: WIB (UTC+7, tanpa jam musim panas). Database tetap menyimpan UTC;
# jam, hari, tanggal, dan batas periode dihitung setelah waktu dikonversi ke WIB.
WIB = timezone(timedelta(hours=7), "WIB")


def _to_wib(dt: datetime) -> datetime:
    """Konversi waktu dari database ke WIB. Nilai tanpa zona waktu (SQLite) dianggap UTC."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(WIB)


def _get_time_slot(hour: int) -> str:
    """Mengelompokkan jam (0-23) ke dalam 5 blok waktu operasional."""
    if 6 <= hour < 11:
        return "Pagi"
    elif 11 <= hour < 15:
        return "Siang"
    elif 15 <= hour < 18:
        return "Sore"
    elif 18 <= hour < 23:
        return "Malam"
    return "Dini Hari"


# Ambang saran tindak lanjut (docs/pertanyaan_bisnis.md bagian 5)
MIN_PAIR_COUNT = 3          # pasangan menu dipakai untuk saran combo bila muncul >= 3 kali
PEAK_SLOT_MIN_PERCENT = 35  # blok ramai dipakai bila memuat >= 35% pesanan valid
LOW_PERFORMER_SHARE = 0.2   # produk berkinerja rendah = 20% terbawah toko
NO_DATA_TEXT = "Data belum tersedia untuk saran tindak lanjut."

# Hasil evaluasi rekomendasi dengan split waktu (analytics/scripts/evaluate_temporal.py, PR #17).
# evaluation_metrics.json sengaja tidak dibaca: skornya dinyatakan tidak valid (bocor)
# di analytics/README.md bagian "Hasil lama dari evaluate_precision.py".
EVALUATION_METRICS_PATH = (
    Path(__file__).resolve().parents[4] / "analytics" / "data" / "evaluation_temporal.json"
)


def load_recommendation_metrics(path: Optional[Path] = None) -> List[ModelMetricItem]:
    """
    Memuat metrik evaluasi model rekomendasi dari file hasil evaluasi.
    Mengembalikan daftar kosong bila file belum ada atau isinya tidak valid,
    agar halaman analitik menampilkan "hasil evaluasi belum tersedia", bukan angka cadangan.
    """
    path = path or EVALUATION_METRICS_PATH
    if not path.exists():
        return []
    try:
        # utf-8-sig: tetap terbaca bila file disimpan editor Windows dengan BOM
        with open(path, "r", encoding="utf-8-sig") as f:
            raw_data = json.load(f)
        items_list = raw_data if isinstance(raw_data, list) else raw_data.get("metrics", [])
        return [ModelMetricItem.model_validate(item) for item in items_list]
    except (OSError, ValueError, AttributeError):
        return []


def _count_pairs(
    session: Session, store_id: str, cutoff: Optional[datetime]
) -> Tuple[Dict[tuple, int], Dict[tuple, tuple]]:
    """
    Menghitung pasangan menu yang dibeli dalam satu pesanan valid (bukan DITOLAK).
    Dipakai bersama oleh ringkasan dan deep-dive agar angkanya selalu sama.
    Mengembalikan (jumlah per pasangan, nama per pasangan); kunci = (product_id_a, product_id_b) terurut.
    """
    items_stmt = (
        select(OrderItem.order_id, OrderItem.product_id, OrderItem.product_name)
        .join(Order, OrderItem.order_id == Order.id)
        .where(Order.store_id == store_id)
        .where(Order.status != OrderStatus.DITOLAK)
    )
    if cutoff is not None:
        items_stmt = items_stmt.where(Order.created_at >= cutoff)
    order_items_rows = session.exec(items_stmt).all()

    items_by_order: Dict[str, Dict[str, str]] = defaultdict(dict)
    for row in order_items_rows:
        order_id, prod_id, prod_name = row[0], row[1], row[2]
        items_by_order[order_id][prod_id] = prod_name

    pair_counts: Dict[tuple, int] = defaultdict(int)
    pair_names: Dict[tuple, tuple] = {}

    for prods in items_by_order.values():
        sorted_pids = sorted(prods.keys())
        n_prods = len(sorted_pids)
        for i in range(n_prods):
            for j in range(i + 1, n_prods):
                pair = (sorted_pids[i], sorted_pids[j])
                pair_counts[pair] += 1
                if pair not in pair_names:
                    pair_names[pair] = (prods[sorted_pids[i]], prods[sorted_pids[j]])

    return pair_counts, pair_names


def _period_start(days: int, now: datetime) -> datetime:
    """
    Awal periode "days hari terakhir" dalam hari kalender WIB, termasuk hari ini:
    pukul 00.00 WIB pada tanggal (hari ini - (days - 1)). Contoh days=7: hari ini dan 6 hari sebelumnya.
    Dikembalikan dalam UTC agar bisa dibandingkan langsung dengan kolom created_at di database.
    Dipakai filter periode dan grafik tren agar angka antar-kartu sama. Pembanding 7 hari memakai
    _period_start(1, now) (00.00 WIB hari ini) sebagai batas akhir, jadi hari ini tidak ikut dibandingkan.
    """
    start_date = _to_wib(now).date() - timedelta(days=days - 1)
    start_wib = datetime(start_date.year, start_date.month, start_date.day, tzinfo=WIB)
    return start_wib.astimezone(timezone.utc)


def _compare_last_7_days(session: Session, store_id: str, now: datetime) -> PeriodComparison:
    """
    Q1: omzet dan pesanan valid 7 hari penuh terakhir vs 7 hari penuh sebelumnya.
    Omzet hanya dari pesanan SELESAI; jumlah pesanan = pesanan valid (bukan DITOLAK).
    Hari ini (WIB) yang belum selesai tidak dihitung, supaya yang dibandingkan selalu 7 hari lengkap
    melawan 7 hari lengkap dan angkanya tidak berubah sepanjang hari.
    7 hari terakhir = kemarin dan 6 tanggal sebelumnya; 7 hari sebelumnya = 7 tanggal sebelum itu.
    Rentang setengah terbuka [awal, akhir): current_end = 00.00 WIB hari ini, jadi tanggal terakhir
    yang dihitung = current_end - 1 hari (sama seperti previous_end). Tidak memakai filter days.
    """
    current_end = _period_start(1, now)  # 00.00 WIB hari ini
    current_start = current_end - timedelta(days=7)
    previous_start = current_start - timedelta(days=7)

    def _totals(start: datetime, end: datetime) -> Tuple[int, int, int]:
        row = session.exec(
            select(
                func.count(Order.id),
                func.coalesce(func.sum(case((Order.status == OrderStatus.SELESAI, 1), else_=0)), 0),
                func.coalesce(func.sum(case((Order.status == OrderStatus.SELESAI, Order.total_amount), else_=0)), 0),
            )
            .where(Order.store_id == store_id)
            .where(Order.status != OrderStatus.DITOLAK)
            .where(Order.created_at >= start)
            .where(Order.created_at < end)
        ).one()
        return int(row[0]), int(row[1]), int(row[2])

    cur_orders, cur_completed, cur_revenue = _totals(current_start, current_end)
    prev_orders, prev_completed, prev_revenue = _totals(previous_start, current_start)

    return PeriodComparison(
        current_start=current_start.isoformat(),
        current_end=current_end.isoformat(),
        previous_start=previous_start.isoformat(),
        previous_end=current_start.isoformat(),
        current_revenue=cur_revenue,
        previous_revenue=prev_revenue,
        revenue_change=cur_revenue - prev_revenue,
        current_valid_orders=cur_orders,
        previous_valid_orders=prev_orders,
        valid_orders_change=cur_orders - prev_orders,
        current_completed_orders=cur_completed,
        previous_completed_orders=prev_completed,
    )


def _week_trend(session: Session, store_id: str, now: datetime) -> List[DailyTrendItem]:
    """
    Tren harian untuk kartu "Minggu ini": 7 hari penuh sampai kemarin, lalu hari ini (berjalan).
    Pesanan valid seluruh toko; tidak memakai filter days atau kategori.
    sales = omzet pesanan SELESAI; orders_count = pesanan valid (bukan DITOLAK).
    """
    today_start = _period_start(1, now)
    start = today_start - timedelta(days=7)
    today = _to_wib(now).date()
    dates = [today - timedelta(days=i) for i in range(7, -1, -1)]
    stats = {d: [0, 0] for d in dates}
    rows = session.exec(
        select(Order.created_at, Order.total_amount, Order.status)
        .where(Order.store_id == store_id)
        .where(Order.status != OrderStatus.DITOLAK)
        .where(Order.created_at >= start)
    ).all()
    for created_at, amount, status in rows:
        d = _to_wib(created_at).date()
        if d in stats:
            if status == OrderStatus.SELESAI:
                stats[d][0] += int(amount)
            stats[d][1] += 1
    return [
        DailyTrendItem(date=d.strftime("%Y-%m-%d"), sales=stats[d][0], orders_count=stats[d][1], is_today=d == today)
        for d in dates
    ]


def _list_top_products(
    session: Session, store_id: str, cutoff: Optional[datetime], category: Optional[str] = None
) -> List[TopProductItem]:
    """
    Produk terlaris (porsi pada pesanan valid), maksimal TOP_PRODUCTS_LIMIT, terurut porsi turun lalu nama.
    Dikelompokkan per product_id (bukan nama) dan memakai nama produk sekarang; ikut filter periode dan kategori.
    """
    qty_stmt = (
        select(Product.id, Product.name, func.sum(OrderItem.quantity))
        .join(Order, OrderItem.order_id == Order.id)
        .join(Product, OrderItem.product_id == Product.id)
        .where(Order.store_id == store_id)
        .where(Order.status != OrderStatus.DITOLAK)
    )
    if cutoff is not None:
        qty_stmt = qty_stmt.where(Order.created_at >= cutoff)
    if category:
        qty_stmt = qty_stmt.where(Product.category == category)
    rows = session.exec(qty_stmt.group_by(Product.id, Product.name)).all()
    top = sorted(((pid, name, int(q)) for pid, name, q in rows), key=lambda r: (-r[2], r[1]))[:TOP_PRODUCTS_LIMIT]
    if not top:
        return []

    view_stmt = (
        select(EventInteraksi.product_id, func.count())
        .where(EventInteraksi.store_id == store_id)
        .where(EventInteraksi.jenis == EventType.VIEW)
        .where(EventInteraksi.product_id.in_([r[0] for r in top]))
    )
    if cutoff is not None:
        view_stmt = view_stmt.where(EventInteraksi.created_at >= cutoff)
    views = {pid: int(c) for pid, c in session.exec(view_stmt.group_by(EventInteraksi.product_id)).all()}
    return [
        TopProductItem(product_id=pid, product_name=name, quantity=q, view_count=views.get(pid, 0))
        for pid, name, q in top
    ]


def _list_low_performers(
    session: Session, store_id: str, cutoff: Optional[datetime], category: Optional[str] = None
) -> List[LowPerformerItem]:
    """
    Q6: produk aktif dengan penjualan (total quantity pada pesanan valid) di 20% terbawah toko.
    Produk aktif yang belum pernah terjual ikut dihitung (quantity 0).
    Ambang: k = ceil(20% x jumlah produk aktif); semua produk dengan quantity <= nilai ke-k masuk daftar.
    Urutan: penjualan terkecil, lalu VIEW terbanyak (sering dilihat tapi jarang dibeli), lalu nama.
    Bila category diisi, perbandingan 20% hanya di antara produk aktif kategori tersebut.
    Daftar kosong bila toko (atau kategori) tidak punya produk aktif.
    """
    products_stmt = (
        select(Product.id, Product.name)
        .where(Product.store_id == store_id)
        .where(Product.is_active == True)  # noqa: E712
    )
    if category:
        products_stmt = products_stmt.where(Product.category == category)
    products = session.exec(products_stmt).all()
    if not products:
        return []

    qty_stmt = (
        select(OrderItem.product_id, func.sum(OrderItem.quantity))
        .join(Order, OrderItem.order_id == Order.id)
        .where(Order.store_id == store_id)
        .where(Order.status != OrderStatus.DITOLAK)
    )
    if cutoff is not None:
        qty_stmt = qty_stmt.where(Order.created_at >= cutoff)
    qty_by_product = {pid: int(q) for pid, q in session.exec(qty_stmt.group_by(OrderItem.product_id)).all()}

    view_stmt = (
        select(EventInteraksi.product_id, func.count())
        .where(EventInteraksi.store_id == store_id)
        .where(EventInteraksi.jenis == EventType.VIEW)
    )
    if cutoff is not None:
        view_stmt = view_stmt.where(EventInteraksi.created_at >= cutoff)
    views_by_product = {pid: int(c) for pid, c in session.exec(view_stmt.group_by(EventInteraksi.product_id)).all()}

    rows = [
        LowPerformerItem(
            product_id=pid,
            product_name=name,
            quantity=qty_by_product.get(pid, 0),
            view_count=views_by_product.get(pid, 0),
        )
        for pid, name in products
    ]
    sorted_qty = sorted(r.quantity for r in rows)
    k = max(1, math.ceil(LOW_PERFORMER_SHARE * len(sorted_qty)))
    threshold = sorted_qty[k - 1]

    candidates = [r for r in rows if r.quantity <= threshold]
    return sorted(candidates, key=lambda r: (r.quantity, -r.view_count, r.product_name))


def _build_actionable_insight(
    session: Session,
    store_id: str,
    cutoff: Optional[datetime],
    total_orders: int,
    rejection_rate: float,
    valid_orders: List[Order],
    low_performers: List[LowPerformerItem],
) -> str:
    """
    Satu saran tindak lanjut per toko (docs/pertanyaan_bisnis.md bagian 5).
    Aturan dicek berurutan, yang pertama terpenuhi dipakai:
    1. Belum ada pesanan -> data belum tersedia.
    2. Tingkat penolakan > 20% -> cek stok/kapasitas.
    3. Ada pasangan menu yang muncul >= 3 kali -> paket combo.
    4. Blok waktu teratas memuat >= 35% pesanan valid -> promosi menjelang blok ramai.
    5. Ada produk aktif di 20% penjualan terbawah -> promosikan/perbaiki tampilan.
    6. Toko tidak punya produk aktif -> data belum tersedia.
    """
    if total_orders == 0:
        return f"Belum ada pesanan masuk pada periode ini. {NO_DATA_TEXT}"

    if rejection_rate > 20.0:
        return (
            f"Tingkat penolakan pesanan cukup tinggi ({rejection_rate}%). "
            "Periksa ketersediaan stok atau kapasitas operasional toko Anda."
        )

    pair_counts, pair_names = _count_pairs(session, store_id, cutoff)
    strong_pairs = [(pair, c) for pair, c in pair_counts.items() if c >= MIN_PAIR_COUNT]
    if strong_pairs:
        best_pair, count = min(strong_pairs, key=lambda x: (-x[1], pair_names[x[0]]))
        name_a, name_b = pair_names[best_pair]
        return (
            f"'{name_a}' dan '{name_b}' dipesan bersamaan dalam {count} pesanan. "
            f"Tawarkan paket combo {name_a} + {name_b}."
        )

    if valid_orders:
        slot_counts: Dict[str, int] = {s: 0 for s in TIME_SLOTS}
        for o in valid_orders:
            slot_counts[_get_time_slot(_to_wib(o.created_at).hour)] += 1
        n_valid = len(valid_orders)
        top_count = max(slot_counts.values())
        top_slots = [s for s in TIME_SLOTS if slot_counts[s] == top_count]
        # Bandingkan dengan bilangan bulat agar 35,0% tepat tetap lolos
        if top_count * 100 >= PEAK_SLOT_MIN_PERCENT * n_valid:
            # Pembulatan .5 ke atas (bilangan bulat), sama dengan Math.round di frontend
            percent = (top_count * 200 + n_valid) // (2 * n_valid)
            if len(top_slots) == 1:
                return (
                    f"Blok {top_slots[0]} memuat {percent}% pesanan valid ({top_count} dari {n_valid}). "
                    "Unggah promosi menjelang blok ramai tersebut."
                )
            # Seri: sebut semua blok teratas, sama dengan kartu "Waktu Paling Ramai" di halaman analitik
            return (
                f"Blok {' dan '.join(top_slots)} sama ramainya, masing-masing memuat {percent}% "
                f"pesanan valid ({top_count} dari {n_valid}). "
                "Unggah promosi menjelang blok-blok ramai tersebut."
            )

    if low_performers:
        low = low_performers[0]
        return (
            f"'{low.product_name}' termasuk 20% penjualan terbawah toko "
            f"({low.quantity} porsi, dilihat {low.view_count} kali). "
            "Promosikan atau perbaiki tampilan produk tersebut."
        )

    return NO_DATA_TEXT


def get_seller_summary(
    session: Session, store_id: str, days: Optional[int] = None, category: Optional[str] = None
) -> SellerSummaryResponse:
    """
    Agregasi data analitik performa toko seller:
    1. Isolasi ketat berbasis store_id (+ filter periode opsional dalam hari).
    2. Total omzet dihitung HANYA dari pesanan SELESAI (uang yang sudah pasti masuk);
       jumlah pesanan, jam ramai, dan menu terlaris tetap memakai pesanan valid (bukan DITOLAK).
    3. Distribusi jam ramai transaksi (0-23).
    4. Tren omzet dan jumlah pesanan (default 7 hari, atau sesuai filter days).
    5. Menu terlaris dan insight bisnis kontekstual.

    Filter kategori (opsional) dihitung per item:
    - pesanan yang dihitung = pesanan yang memuat minimal satu item kategori tersebut;
    - omzet = subtotal item kategori tersebut saja (sesuai "omzet kategori" di
      docs/pertanyaan_bisnis.md bagian 4), bukan total_amount pesanan utuh;
    - menu terlaris dan produk berkinerja rendah dibatasi pada kategori tersebut.
    Saran tindak lanjut dan pembanding 7 hari tetap dihitung untuk seluruh toko.
    """
    # Filter periode dalam hari kalender WIB (hari ini + days-1 tanggal sebelumnya)
    cutoff = _period_start(days, datetime.now(timezone.utc)) if days is not None else None

    # 1. Ambil pesanan untuk toko ini (opsional terfilter periode)
    orders_stmt = select(Order).where(Order.store_id == store_id)
    if cutoff is not None:
        orders_stmt = orders_stmt.where(Order.created_at >= cutoff)
    store_orders: List[Order] = list(session.exec(orders_stmt).all())
    store_valid_orders = [o for o in store_orders if o.status != OrderStatus.DITOLAK]

    # 1b. Filter kategori: subtotal item kategori per pesanan
    category_subtotal: Dict[str, int] = {}
    if category:
        cat_stmt = (
            select(OrderItem.order_id, OrderItem.subtotal)
            .join(Order, OrderItem.order_id == Order.id)
            .join(Product, OrderItem.product_id == Product.id)
            .where(Order.store_id == store_id)
            .where(Product.category == category)
        )
        if cutoff is not None:
            cat_stmt = cat_stmt.where(Order.created_at >= cutoff)
        for order_id, subtotal in session.exec(cat_stmt).all():
            category_subtotal[order_id] = category_subtotal.get(order_id, 0) + int(subtotal)
        all_orders = [o for o in store_orders if o.id in category_subtotal]
    else:
        all_orders = store_orders

    def _order_value(o: Order) -> int:
        return category_subtotal[o.id] if category else o.total_amount

    total_orders = len(all_orders)
    pending_orders = sum(1 for o in all_orders if o.status == OrderStatus.MENUNGGU_KONFIRMASI)
    completed_orders = sum(1 for o in all_orders if o.status == OrderStatus.SELESAI)
    rejection_rate = _rejection_rate(all_orders)

    # 2. Pesanan valid (bukan DITOLAK) untuk pola permintaan; omzet hanya dari pesanan SELESAI
    valid_orders = [o for o in all_orders if o.status != OrderStatus.DITOLAK]
    total_revenue = sum(_order_value(o) for o in valid_orders if o.status == OrderStatus.SELESAI)

    # 3. Distribusi jam pesanan valid (0-23, WIB); pesanan DITOLAK tidak dihitung,
    #    sama dengan definisi blok waktu di docs/pertanyaan_bisnis.md bagian 4
    hour_counts: Dict[int, int] = {h: 0 for h in range(24)}
    for o in valid_orders:
        hour_counts[_to_wib(o.created_at).hour] += 1

    busy_hours_distribution = [
        BusyHourItem(hour=h, count=hour_counts[h]) for h in range(24)
    ]
    # Rentang tanggal (WIB) pesanan yang dihitung, untuk keterangan grafik per jam
    counted_dates = [_to_wib(o.created_at).date() for o in valid_orders]

    # 4. Tren penjualan harian (default 7 hari, atau sesuai filter days)
    trend_days = days if days is not None else 7
    today = _to_wib(datetime.now(timezone.utc)).date()
    dates_trend = [(today - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(trend_days - 1, -1, -1)]
    daily_stats = {d: {"sales": 0, "orders_count": 0} for d in dates_trend}

    for o in valid_orders:
        d_str = _to_wib(o.created_at).strftime("%Y-%m-%d")
        if d_str in daily_stats:
            if o.status == OrderStatus.SELESAI:
                daily_stats[d_str]["sales"] += _order_value(o)
            daily_stats[d_str]["orders_count"] += 1

    sales_trend_7d = [
        SalesTrendItem(
            date=d,
            sales=daily_stats[d]["sales"],
            orders_count=daily_stats[d]["orders_count"],
        )
        for d in dates_trend
    ]

    # 5. Menu terlaris (agregasi order_items pada pesanan valid milik store ini)
    item_stmt = (
        select(OrderItem.product_name, func.sum(OrderItem.quantity).label("total_qty"))
        .join(Order, OrderItem.order_id == Order.id)
        .where(Order.store_id == store_id)
        .where(Order.status != OrderStatus.DITOLAK)
    )
    if cutoff is not None:
        item_stmt = item_stmt.where(Order.created_at >= cutoff)
    if category:
        item_stmt = item_stmt.join(Product, OrderItem.product_id == Product.id).where(Product.category == category)
    item_stmt = item_stmt.group_by(OrderItem.product_name).order_by(func.sum(OrderItem.quantity).desc())
    top_row = session.exec(item_stmt).first()
    top_selling_product: Optional[str] = top_row[0] if top_row else None

    # 6. Produk berkinerja rendah (Q6); kosong bila belum ada pesanan pada periode
    store_low_performers = (
        _list_low_performers(session, store_id, cutoff) if store_orders else []
    )
    if category:
        low_performing_products = (
            _list_low_performers(session, store_id, cutoff, category) if all_orders else []
        )
    else:
        low_performing_products = store_low_performers

    # 7. Satu saran tindak lanjut untuk seluruh toko (aturan di docs/pertanyaan_bisnis.md bagian 5)
    actionable_insight = _build_actionable_insight(
        session=session,
        store_id=store_id,
        cutoff=cutoff,
        total_orders=len(store_orders),
        rejection_rate=_rejection_rate(store_orders),
        valid_orders=store_valid_orders,
        low_performers=store_low_performers,
    )

    # 8. Pembanding 7 hari (Q1), selalu dari waktu sekarang, tidak terpengaruh filter
    period_comparison = _compare_last_7_days(session, store_id, datetime.now(timezone.utc))

    # 9. Data tambahan untuk tampilan dasbor: jumlah per status, produk terlaris, tren minggu ini
    status_counts = [
        StatusCountItem(status=s.value, count=sum(1 for o in all_orders if o.status == s)) for s in STATUS_ORDER
    ]
    top_products = _list_top_products(session, store_id, cutoff, category) if all_orders else []
    week_trend = _week_trend(session, store_id, datetime.now(timezone.utc))

    # 10. Daftar kategori produk toko untuk pilihan filter (dibaca dari data, bukan daftar tetap)
    available_categories = sorted(
        session.exec(select(Product.category).where(Product.store_id == store_id).distinct()).all()
    )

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
        period_comparison=period_comparison,
        low_performing_products=low_performing_products,
        available_categories=available_categories,
        status_counts=status_counts,
        top_products=top_products,
        week_trend=week_trend,
        first_order_date=min(counted_dates).isoformat() if counted_dates else None,
        last_order_date=max(counted_dates).isoformat() if counted_dates else None,
    )


def _rejection_rate(orders: List[Order]) -> float:
    """Persen pesanan DITOLAK dari semua pesanan (satu desimal); 0 bila tidak ada pesanan."""
    if not orders:
        return 0.0
    rejected = sum(1 for o in orders if o.status == OrderStatus.DITOLAK)
    return round(rejected / len(orders) * 100.0, 1)


def get_seller_deep_dive(
    session: Session, store_id: str, days: Optional[int] = None
) -> SellerDeepDiveResponse:
    """
    Eksplorasi Analitik Lanjutan (Data Science Deep-Dive) untuk Penjual:
    1. Market Basket Analysis: Pasangan menu yang sering dibeli bersamaan pada pesanan valid.
    2. Heatmap Aktivitas Pesanan: Sebaran hari (Senin-Minggu) x blok waktu (Pagi/Siang/Sore/Malam/Dini Hari).
    3. Evaluasi Model Rekomendasi: Benchmark Precision@K dan Hit Rate dari model AI.
    """
    # Filter periode dalam hari kalender WIB (hari ini + days-1 tanggal sebelumnya)
    cutoff = _period_start(days, datetime.now(timezone.utc)) if days is not None else None

    # 1. Market Basket Analysis (Co-occurrence) pada pesanan valid milik toko ini
    pair_counts, pair_names = _count_pairs(session, store_id, cutoff)

    # Top 10 pasangan; urutan sama dengan saran tindak lanjut: jumlah terbanyak, lalu nama menu (seri tidak acak)
    top_pairs = sorted(pair_counts.items(), key=lambda x: (-x[1], pair_names[x[0]]))[:10]

    basket_cooccurrence: List[BasketCooccurrenceItem] = []
    for (p_a, p_b), count in top_pairs:
        name_a, name_b = pair_names[(p_a, p_b)]
        # Saran combo hanya bila pasangan muncul >= 3 kali (docs/pertanyaan_bisnis.md Q5)
        meets_threshold = count >= MIN_PAIR_COUNT
        if meets_threshold:
            suggestion = (
                f"Paket Combo: Diskon bundling untuk '{name_a}' + '{name_b}' "
                f"(sering dipesan bersama {count}x)."
            )
        else:
            suggestion = (
                f"Bukti lemah: baru dipesan bersama {count}x. "
                f"Belum disarankan sebagai paket combo (minimal {MIN_PAIR_COUNT}x)."
            )
        basket_cooccurrence.append(
            BasketCooccurrenceItem(
                product_a_id=p_a,
                product_a_name=name_a,
                product_b_id=p_b,
                product_b_name=name_b,
                pair_count=count,
                meets_combo_threshold=meets_threshold,
                bundle_suggestion=suggestion,
            )
        )

    # 2. Heatmap Pola Waktu (Hari x Jam)
    heatmap_matrix = {(d, s): 0 for d in DAYS_OF_WEEK for s in TIME_SLOTS}

    orders_stmt = (
        select(Order.created_at)
        .where(Order.store_id == store_id)
        .where(Order.status != OrderStatus.DITOLAK)
    )
    if cutoff is not None:
        orders_stmt = orders_stmt.where(Order.created_at >= cutoff)
    order_dates = session.exec(orders_stmt).all()

    for created_at in order_dates:
        # Hari dan blok waktu menurut WIB
        dt = _to_wib(created_at)
        day_name = DAYS_OF_WEEK[dt.weekday()]
        slot_name = _get_time_slot(dt.hour)
        heatmap_matrix[(day_name, slot_name)] += 1

    heatmap = [
        HeatmapCell(
            day_of_week=d,
            time_slot=s,
            order_count=heatmap_matrix[(d, s)],
        )
        for d in DAYS_OF_WEEK
        for s in TIME_SLOTS
    ]

    # 3. Metrik evaluasi model rekomendasi (hasil evaluasi offline, bukan dampak ke pembeli)
    recommendation_metrics = load_recommendation_metrics()

    return SellerDeepDiveResponse(
        store_id=store_id,
        heatmap=heatmap,
        basket_cooccurrence=basket_cooccurrence,
        recommendation_metrics=recommendation_metrics,
    )
