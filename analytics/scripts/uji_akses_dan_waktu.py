"""
Uji dasbor seller kelompok D (akses dan isolasi antartoko) dan E (batas waktu WIB), issue #13.

Skrip ini MENGUBAH database yang diberikan: mendaftarkan toko B dan toko C lewat API, menambah produk
dan pesanan, lalu menggeser waktu pesanan toko C dengan SQL untuk menguji batas jam dan tanggal.
Karena itu jalankan hanya pada SALINAN database demo (hasil seeder), bukan procura.db kerja.

- Toko A = toko demo yang sudah ada (default `reseller-contoh`).
- Toko B = toko baru untuk uji isolasi (D).
- Toko C = toko kecil dengan 7 pesanan pada jam batas (E).
Akun uji dibuat acak saat skrip berjalan; kata sandinya tidak dicetak dan tidak disimpan.
Panggilan API memakai TestClient (tanpa server, tanpa jaringan). Kunci Gemini dikosongkan.

Cara pakai (dari root repo):
    python -X utf8 analytics/scripts/uji_akses_dan_waktu.py --db path/ke/salinan.db
Kode keluar 0 bila semua uji lulus.
"""

import argparse
import os
import secrets
import sqlite3
import sys
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WIB = timezone(timedelta(hours=7))
HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
hasil = []  # (ID, uji, harapan, hasil aktual, lulus)


def cek(id_, uji, harapan, aktual, lulus):
    hasil.append((id_, uji, harapan, str(aktual), bool(lulus)))


def semua_id(data) -> set:
    """Kumpulkan semua nilai kunci `id`/`product_id`/`product_a_id`/`product_b_id` dari JSON."""
    keluar = set()
    if isinstance(data, dict):
        for k, v in data.items():
            if k in ("id", "product_id", "product_a_id", "product_b_id") and isinstance(v, str):
                keluar.add(v)
            keluar |= semua_id(v)
    elif isinstance(data, list):
        for v in data:
            keluar |= semua_id(v)
    return keluar


def siapkan_aplikasi(db: Path):
    os.environ["DATABASE_URL"] = f"sqlite:///{db.as_posix()}"
    os.environ["GEMINI_API_KEY"] = ""
    sys.path.insert(0, str(ROOT / "backend"))
    import logging
    logging.disable(logging.CRITICAL)
    from fastapi.testclient import TestClient
    from app.common.security import create_access_token
    from app.main import app
    return TestClient(app), create_access_token


def main() -> int:
    ap = argparse.ArgumentParser(description="Uji D (akses/isolasi) dan E (batas waktu WIB) dasbor seller")
    ap.add_argument("--db", required=True, type=Path, help="SALINAN database demo (akan diubah)")
    ap.add_argument("--slug", default="reseller-contoh", help="slug toko A (toko demo)")
    args = ap.parse_args()
    db = args.db.resolve()
    if db.name == "procura.db":
        sys.exit("Pakai salinan database (nama selain procura.db): skrip ini menambah data.")

    klien, buat_token = siapkan_aplikasi(db)
    con = sqlite3.connect(db, isolation_level=None)  # autocommit: tidak menahan kunci tulis
    store_a, user_a = con.execute("SELECT id, user_id FROM stores WHERE slug = ?", (args.slug,)).fetchone()
    kepala_a = {"Authorization": f"Bearer {buat_token({'sub': user_a, 'store_id': store_a, 'role': 'SELLER'})}"}
    api = "/api/v1"
    akhiran = secrets.token_hex(3)

    def daftar(huruf):
        r = klien.post(f"{api}/auth/register", json={
            "email": f"uji-{huruf}-{akhiran}@procura.test", "password": secrets.token_urlsafe(12),
            "full_name": f"Seller Uji {huruf.upper()}", "phone": "080000000000",
            "store_name": f"Toko Uji {huruf.upper()}", "store_slug": f"toko-uji-{huruf}-{akhiran}",
        })
        r.raise_for_status()
        j = r.json()
        return j["store"]["id"], j["store"]["slug"], {"Authorization": f"Bearer {j['access_token']}"}

    def tambah_produk(kepala, nama, harga, kategori):
        r = klien.post(f"{api}/products", headers=kepala, json={
            "name": nama, "price": harga, "stock": 100, "category": kategori})
        r.raise_for_status()
        return r.json()["id"]

    def checkout(store_id, items):
        return klien.post(f"{api}/orders/checkout", json={
            "store_id": store_id, "customer_name": "Pembeli Uji", "customer_phone": "080000000001",
            "customer_address": "Alamat uji fiktif", "items": [{"product_id": p, "quantity": 1} for p in items]})

    ringkasan = lambda kepala, **p: klien.get(f"{api}/analytics/seller/summary", headers=kepala, params=p)  # noqa: E731
    analisis = lambda kepala, **p: klien.get(f"{api}/analytics/seller/deep-dive", headers=kepala, params=p)  # noqa: E731

    # ======================================================== D. Akses dan isolasi
    for jalur in ("summary", "deep-dive"):
        r = klien.get(f"{api}/analytics/seller/{jalur}")
        cek("D-01", f"{jalur} tanpa token", "401", r.status_code, r.status_code == 401)
        r = klien.get(f"{api}/analytics/seller/{jalur}", headers={"Authorization": "Bearer bukan-token"})
        cek("D-01", f"{jalur} dengan token rusak", "401", r.status_code, r.status_code == 401)
        kadaluwarsa = buat_token({"sub": user_a, "store_id": store_a, "role": "SELLER"}, timedelta(minutes=-1))
        r = klien.get(f"{api}/analytics/seller/{jalur}", headers={"Authorization": f"Bearer {kadaluwarsa}"})
        cek("D-04", f"{jalur} dengan token kedaluwarsa", "401", r.status_code, r.status_code == 401)

    def tanpa_waktu_kini(j):
        j = dict(j)
        j["period_comparison"] = {k: v for k, v in j["period_comparison"].items() if k != "current_end"}
        return j

    a_sebelum = tanpa_waktu_kini(ringkasan(kepala_a).json())
    a_analisis_sebelum = analisis(kepala_a).json()
    produk_a = {p for (p,) in con.execute("SELECT id FROM products WHERE store_id = ?", (store_a,))}
    pa = sorted(produk_a)[0]
    nama_pa = con.execute("SELECT name FROM products WHERE id = ?", (pa,)).fetchone()[0]
    pesanan_a = con.execute(
        "SELECT id, status FROM orders WHERE store_id = ? AND status = 'MENUNGGU_KONFIRMASI' LIMIT 1", (store_a,)).fetchone()

    store_b, slug_b, kepala_b = daftar("b")
    # B sebelum punya data = toko tanpa riwayat (dicatat juga untuk C-01 lewat API)
    rb0 = ringkasan(kepala_b).json()
    cek("C-01", "Ringkasan toko B baru (0 produk, 0 pesanan)", "semua 0, tanpa error",
        f"pesanan {rb0['total_orders']}, omzet {rb0['total_revenue']}, saran: {rb0['actionable_insight'][:60]}",
        rb0["total_orders"] == 0 and rb0["total_revenue"] == 0 and rb0["top_selling_product"] is None)
    pb = tambah_produk(kepala_b, "Produk Uji B", 12000, "Uji")
    r = checkout(store_b, [pb])
    pesanan_b = r.json()["id"]
    cek("D-02", "Pembeli checkout ke toko B", "201", r.status_code, r.status_code == 201)

    rb = ringkasan(kepala_b).json()
    # Omzet hanya dari pesanan SELESAI: pesanan baru (Menunggu) belum menambah omzet
    cek("D-02", "Ringkasan B hanya data B (pesanan masih Menunggu)", "1 pesanan, omzet 0, kategori ['Uji']",
        f"{rb['total_orders']} pesanan, omzet {rb['total_revenue']}, kategori {rb['available_categories']}",
        rb["total_orders"] == 1 and rb["total_revenue"] == 0 and rb["available_categories"] == ["Uji"])
    for p in ({"days": 7}, {"days": 30}, {"category": "Pizza"}):
        j = ringkasan(kepala_b, **p).json()
        harap = 0 if "category" in p else 1
        cek("D-02", f"Ringkasan B dengan filter {p}", f"{harap} pesanan (tanpa data A)", j["total_orders"],
            j["total_orders"] == harap and not (semua_id(j) & produk_a))
    db_ = analisis(kepala_b).json()
    cek("D-02", "Analisis B tanpa produk A", "heatmap 1, produk A 0",
        f"heatmap {sum(c['order_count'] for c in db_['heatmap'])}, produk A {len(semua_id(db_) & produk_a)}",
        sum(c["order_count"] for c in db_["heatmap"]) == 1 and not (semua_id(db_) & produk_a))

    # Akses silang (inti uji isolasi 2 Des diulang di kode sekarang)
    j = klien.get(f"{api}/products", headers=kepala_b).json()
    cek("D-03", "B melihat daftar produknya", "tanpa produk A", f"produk A ikut: {len(semua_id(j) & produk_a)}",
        not (semua_id(j) & produk_a) and pb in semua_id(j))
    r = klien.get(f"{api}/products/{pa}", headers=kepala_b)
    cek("D-03", "B membuka detail produk A", "404", r.status_code, r.status_code == 404)
    r = klien.put(f"{api}/products/{pa}", headers=kepala_b, json={"name": "Diubah B", "price": 1, "stock": 1, "category": "X"})
    nama_kini = con.execute("SELECT name FROM products WHERE id = ?", (pa,)).fetchone()[0]
    cek("D-03", "B mengubah produk A", "403/404, nama A tetap", f"{r.status_code}, nama: {nama_kini}",
        r.status_code in (403, 404) and nama_kini == nama_pa)
    r = klien.delete(f"{api}/products/{pa}", headers=kepala_b)
    masih = klien.get(f"{api}/products/{pa}", headers=kepala_a).status_code
    cek("D-03", "B menghapus produk A", "403/404, produk A masih ada", f"{r.status_code}, A membuka: {masih}",
        r.status_code in (403, 404) and masih == 200)
    j = klien.get(f"{api}/orders", headers=kepala_b).json()
    id_pesanan_a = {o for (o,) in con.execute("SELECT id FROM orders WHERE store_id = ?", (store_a,))}
    cek("D-03", "B melihat daftar pesanannya", "hanya pesanan B",
        f"pesanan A ikut: {len(semua_id(j) & id_pesanan_a)}", pesanan_b in semua_id(j) and not (semua_id(j) & id_pesanan_a))
    if pesanan_a:
        r = klien.patch(f"{api}/orders/{pesanan_a[0]}/status", headers=kepala_b, json={"status": "DITOLAK"})
        st = con.execute("SELECT status FROM orders WHERE id = ?", (pesanan_a[0],)).fetchone()[0]
        cek("D-03", "B menolak pesanan A", "403, status A tetap", f"{r.status_code}, status: {st}",
            r.status_code == 403 and st == pesanan_a[1])
    r = klien.patch(f"{api}/orders/{pesanan_b}/status", headers=kepala_a, json={"status": "DITOLAK"})
    st = con.execute("SELECT status FROM orders WHERE id = ?", (pesanan_b,)).fetchone()[0]
    cek("D-03", "A menolak pesanan B", "403, status B tetap", f"{r.status_code}, status: {st}",
        r.status_code == 403 and st == "MENUNGGU_KONFIRMASI")
    for status in ("DIKONFIRMASI", "SELESAI"):
        klien.patch(f"{api}/orders/{pesanan_b}/status", headers=kepala_b, json={"status": status}).raise_for_status()
    rb = ringkasan(kepala_b).json()
    cek("D-02", "Ringkasan B setelah B menandai pesanannya Selesai", "1 pesanan, omzet 12000",
        f"{rb['total_orders']} pesanan, omzet {rb['total_revenue']}",
        rb["total_orders"] == 1 and rb["total_revenue"] == 12000)
    r = checkout(store_a, [pb])
    cek("D-03", "Checkout ke toko A dengan produk B", "400", r.status_code, r.status_code == 400)
    r = klien.post(f"{api}/events", json={"store_id": store_a, "product_id": pb, "jenis": "VIEW", "sesi_id": "sesi-uji"})
    cek("D-03", "Event VIEW toko A untuk produk B", "404", r.status_code, r.status_code == 404)
    eta = semua_id(klien.get(f"{api}/stores/{args.slug}/products").json())
    etb = semua_id(klien.get(f"{api}/stores/{slug_b}/products").json())
    cek("D-03", "Etalase A dan etalase B", "tidak saling memuat produk",
        f"irisan {len((eta & {pb}) | (etb & produk_a))}", pb not in eta and not (etb & produk_a))
    r = klien.get(f"{api}/recommendations/{store_b}")
    cek("D-03", "Rekomendasi etalase B", "tanpa produk A", f"{r.status_code}, produk A: {len(semua_id(r.json()) & produk_a)}",
        r.status_code == 200 and not (semua_id(r.json()) & produk_a))
    r = klien.post(f"{api}/promotions/generate", headers=kepala_b, json={"store_id": store_a, "channel": "WHATSAPP_STATUS"})
    cek("D-03", "B membuat promosi atas nama toko A", "403", r.status_code, r.status_code == 403)
    r = klien.post(f"{api}/promotions/generate", headers=kepala_b,
                   json={"store_id": store_b, "product_id": pa, "channel": "WHATSAPP_STATUS"})
    cek("D-03", "B membuat promosi untuk produk A", "403/404", r.status_code, r.status_code in (403, 404))

    a_sesudah = tanpa_waktu_kini(ringkasan(kepala_a).json())
    cek("D-02", "Ringkasan A setelah B punya data", "sama persis dengan sebelum uji",
        f"pesanan {a_sesudah['total_orders']} (awal {a_sebelum['total_orders']}), omzet {a_sesudah['total_revenue']}",
        a_sesudah == a_sebelum)
    cek("D-02", "Analisis A setelah B punya data", "sama persis dengan sebelum uji", "dibandingkan utuh",
        analisis(kepala_a).json() == a_analisis_sebelum)

    # ======================================================== E. Batas waktu WIB (toko C)
    store_c, _, kepala_c = daftar("c")
    pc = tambah_produk(kepala_c, "Produk Uji C", 10000, "Uji")
    kini = datetime.now(WIB)
    T = kini.date()
    jam = lambda tgl, h, m=0, s=0: datetime(tgl.year, tgl.month, tgl.day, h, m, s, tzinfo=WIB)  # noqa: E731
    rencana = [  # (kode, waktu WIB, ditolak?)
        ("o1", jam(T - timedelta(days=2), 23, 30), False),
        ("o2", jam(T - timedelta(days=2), 23, 30), True),
        ("o3", jam(T - timedelta(days=1), 0, 30), False),
        ("o4", jam(T, 0, 0, 0), False),
        ("o5", jam(T - timedelta(days=1), 23, 59, 59), False),
        ("o6", jam(T - timedelta(days=6), 0, 0, 0), False),
        ("o7", jam(T - timedelta(days=7), 23, 59, 59), False),
    ]
    for kode, waktu, tolak in rencana:
        r = checkout(store_c, [pc])
        r.raise_for_status()
        oid = r.json()["id"]
        if tolak:
            klien.patch(f"{api}/orders/{oid}/status", headers=kepala_c, json={"status": "DITOLAK"}).raise_for_status()
        utc = waktu.astimezone(timezone.utc).replace(tzinfo=None)
        con.execute("UPDATE orders SET created_at = ? WHERE id = ?", (utc.strftime("%Y-%m-%d %H:%M:%S.%f"), oid))
    con.commit()
    valid = [w for _, w, t in rencana if not t]

    rc = ringkasan(kepala_c).json()
    jam_api = {x["hour"]: x["count"] for x in rc["busy_hours_distribution"] if x["count"]}
    cek("E-01", "Pesanan 23.30 WIB (16.30 UTC) masuk jam 23; pesanan ditolak tidak dihitung",
        "jam 0: 3 (00.00, 00.00, 00.30), jam 23: 3 (23.30, 23.59, 23.59)", jam_api, jam_api == {0: 3, 23: 3})
    tren = {t["date"]: t["orders_count"] for t in rc["sales_trend_7d"] if t["orders_count"]}
    harap = Counter(w.date().isoformat() for w in valid if w.date() >= T - timedelta(days=6))
    cek("E-02", "Tanggal tren memakai WIB (00.30 WIB = 17.30 UTC hari sebelumnya)", dict(sorted(harap.items())),
        tren, tren == dict(harap))
    heat = {(c["day_of_week"], c["time_slot"]): c["order_count"]
            for c in analisis(kepala_c).json()["heatmap"] if c["order_count"]}
    harap_heat = Counter((HARI[w.weekday()], "Dini Hari") for w in valid)
    cek("E-02", "Heatmap: hari dan blok WIB (23.xx dan 00.xx = Dini Hari)", dict(harap_heat), heat, heat == dict(harap_heat))
    for days, harap_n, ket in [(1, 1, "hanya 00.00 hari ini; 23.59.59 kemarin tidak"),
                              (7, 6, "00.00 enam hari lalu masuk; 23.59.59 tujuh hari lalu tidak")]:
        j = ringkasan(kepala_c, days=days).json()
        cek("E-03", f"Batas filter {days} hari ({ket})", f"{harap_n} pesanan", j["total_orders"], j["total_orders"] == harap_n)
    j = ringkasan(kepala_c, days=7).json()
    cek("E-03", "Penolakan 7 hari (1 dari 6)", "16.7", j["rejection_rate"], j["rejection_rate"] == 16.7)
    # Pembanding 7 hari penuh: [00.00 WIB tujuh hari lalu, 00.00 WIB hari ini); hari ini tidak dihitung
    pc7 = rc["period_comparison"]
    mulai_harap, akhir_harap = jam(T - timedelta(days=7), 0), jam(T, 0)
    mulai = datetime.fromisoformat(pc7["current_start"]).astimezone(WIB)
    akhir = datetime.fromisoformat(pc7["current_end"]).astimezone(WIB)
    ini = sum(1 for w in valid if mulai_harap <= w < akhir_harap)
    lalu = sum(1 for w in valid if mulai_harap - timedelta(days=7) <= w < mulai_harap)
    cek("E-04", "Pembanding 7 hari penuh: 00.00 WIB tujuh hari lalu s.d. 00.00 WIB hari ini (pesanan 00.00 hari ini tidak masuk)",
        f"{mulai_harap:%d-%m %H.%M} s.d. {akhir_harap:%d-%m %H.%M}, ini {ini}, lalu {lalu}",
        f"{mulai:%d-%m %H.%M} s.d. {akhir:%d-%m %H.%M}, ini {pc7['current_valid_orders']}, lalu {pc7['previous_valid_orders']}",
        mulai == mulai_harap and akhir == akhir_harap
        and pc7["current_valid_orders"] == ini and pc7["previous_valid_orders"] == lalu)
    minggu = {x["date"]: x["orders_count"] for x in rc["week_trend"] if x["orders_count"]}
    harap_minggu = Counter(w.date().isoformat() for w in valid if w.date() >= T - timedelta(days=7))
    cek("E-05", "Minggu ini (week_trend): 8 tanggal WIB, hari ini di akhir", dict(sorted(harap_minggu.items())),
        minggu, minggu == dict(harap_minggu) and len(rc["week_trend"]) == 8
        and rc["week_trend"][-1]["date"] == T.isoformat() and rc["week_trend"][-1]["is_today"])

    if datetime.now(WIB).date() != T:
        print("PERINGATAN: tanggal berganti saat skrip berjalan; jalankan ulang.")
    con.close()

    lulus = sum(h[4] for h in hasil)
    print(f"Waktu uji: {kini:%d-%m-%Y %H.%M} WIB | DB: {db.name}")
    print(f"Hasil: {lulus} dari {len(hasil)} uji lulus\n")
    print("| No | ID | Uji | Harapan | Hasil | Lulus |\n|---|---|---|---|---|---|")
    for i, (id_, uji, harap, aktual, ok) in enumerate(hasil, 1):
        print(f"| {i} | {id_} | {uji} | {harap} | {aktual} | {'Ya' if ok else '**Tidak**'} |")
    return 0 if lulus == len(hasil) else 1


if __name__ == "__main__":
    sys.exit(main())
