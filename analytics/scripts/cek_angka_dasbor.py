"""
Uji #10 Project Plan: angka dasbor seller harus cocok dengan query basis data.

Skrip ini membandingkan dua sumber untuk satu toko:
1. Respons API dasbor (`GET /api/v1/analytics/seller/summary` dan `/deep-dive`), dipanggil lewat
   TestClient dengan token toko tersebut, sama seperti halaman seller memanggilnya.
2. Hitungan ulang yang **tidak memakai** `service.py`: baris mentah diambil dengan SQL (sqlite3),
   lalu dihitung dengan Python biasa mengikuti definisi di docs/pertanyaan_bisnis.md.

Semua kombinasi filter dicek: periode {semua, 7, 30, 90 hari} x kategori {semua + tiap kategori toko}.
Skrip hanya membaca (SQL dibuka read-only, API yang dipanggil hanya GET). Tetap jalankan pada
SALINAN database, bukan procura.db yang dipakai sehari-hari.

Cara pakai (dari root repo, Python env project):
    python -X utf8 analytics/scripts/cek_angka_dasbor.py --db path/ke/salinan.db --slug reseller-contoh
Kode keluar 0 bila semua cocok, 1 bila ada selisih.
"""

import argparse
import math
import os
import sqlite3
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WIB = timezone(timedelta(hours=7))
HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
BLOK = ["Pagi", "Siang", "Sore", "Malam", "Dini Hari"]
PERIODE = [None, 7, 30, 90]
MIN_PASANGAN = 3        # pertanyaan_bisnis.md Q5 / aturan saran 3
MIN_PERSEN_BLOK = 35    # aturan saran 4
MAKS_PENOLAKAN = 20.0   # aturan saran 2
STATUS = ["MENUNGGU_KONFIRMASI", "DIKONFIRMASI", "SELESAI", "DITOLAK"]
N_TERLARIS = 3          # top_products


# ---------------------------------------------------------------- data mentah (SQL)
def parse_utc(teks: str) -> datetime:
    """created_at di SQLite disimpan tanpa zona waktu dan berarti UTC."""
    return datetime.fromisoformat(teks).replace(tzinfo=timezone.utc)


def blok_waktu(jam: int) -> str:
    if 6 <= jam < 11:
        return "Pagi"
    if 11 <= jam < 15:
        return "Siang"
    if 15 <= jam < 18:
        return "Sore"
    if 18 <= jam < 23:
        return "Malam"
    return "Dini Hari"


def baca_data(db_path: Path, slug: str) -> dict:
    con = sqlite3.connect(f"file:{db_path.as_posix()}?mode=ro", uri=True)
    toko = con.execute("SELECT id, user_id, name FROM stores WHERE slug = ?", (slug,)).fetchone()
    if toko is None:
        sys.exit(f"Toko dengan slug '{slug}' tidak ada di database.")
    store_id, user_id, nama = toko
    pesanan = [
        {"id": i, "total": int(t), "status": s, "waktu": parse_utc(w)}
        for i, t, s, w in con.execute(
            "SELECT id, total_amount, status, created_at FROM orders WHERE store_id = ?", (store_id,)
        )
    ]
    item = [
        {"order_id": o, "product_id": p, "nama": n, "qty": int(q), "subtotal": int(s), "kategori": k}
        for o, p, n, q, s, k in con.execute(
            """SELECT oi.order_id, oi.product_id, oi.product_name, oi.quantity, oi.subtotal, pr.category
               FROM order_items oi
               JOIN orders o ON o.id = oi.order_id
               LEFT JOIN products pr ON pr.id = oi.product_id
               WHERE o.store_id = ?""",
            (store_id,),
        )
    ]
    produk = [
        {"id": i, "nama": n, "kategori": k, "aktif": bool(a)}
        for i, n, k, a in con.execute(
            "SELECT id, name, category, is_active FROM products WHERE store_id = ?", (store_id,)
        )
    ]
    lihat = [
        {"product_id": p, "waktu": parse_utc(w)}
        for p, w in con.execute(
            "SELECT product_id, created_at FROM event_interaksi WHERE store_id = ? AND jenis = 'VIEW'",
            (store_id,),
        )
    ]
    con.close()
    return {"store_id": store_id, "user_id": user_id, "nama": nama,
            "pesanan": pesanan, "item": item, "produk": produk, "lihat": lihat}


# ---------------------------------------------------------------- hitungan ulang
def awal_periode(days, now: datetime):
    """00.00 WIB pada tanggal (hari ini - (days-1)); None berarti semua waktu."""
    if days is None:
        return None
    tgl = now.astimezone(WIB).date() - timedelta(days=days - 1)
    return datetime(tgl.year, tgl.month, tgl.day, tzinfo=WIB)


def dalam(waktu: datetime, awal) -> bool:
    return awal is None or waktu >= awal


def harapan_ringkasan(d: dict, days, kategori, now: datetime) -> dict:
    awal = awal_periode(days, now)
    pesanan_periode = [o for o in d["pesanan"] if dalam(o["waktu"], awal)]
    if kategori:
        sub = defaultdict(int)
        for it in d["item"]:
            if it["kategori"] == kategori:
                sub[it["order_id"]] += it["subtotal"]
        dihitung = [o for o in pesanan_periode if o["id"] in sub]
        nilai = lambda o: sub[o["id"]]  # noqa: E731
    else:
        dihitung = pesanan_periode
        nilai = lambda o: o["total"]  # noqa: E731
    valid = [o for o in dihitung if o["status"] != "DITOLAK"]
    id_valid = {o["id"] for o in valid}
    selesai = [o for o in valid if o["status"] == "SELESAI"]

    # Menu terlaris: porsi terbanyak per nama produk pada pesanan valid (seri = semua nama teratas)
    porsi = Counter()
    for it in d["item"]:
        if it["order_id"] in id_valid and (not kategori or it["kategori"] == kategori):
            porsi[it["nama"]] += it["qty"]
    puncak = max(porsi.values(), default=0)
    terlaris = {n for n, q in porsi.items() if q == puncak} if porsi else {None}

    # Tren harian
    n_hari = days if days is not None else 7
    hari_ini = now.astimezone(WIB).date()
    tanggal = [hari_ini - timedelta(days=i) for i in range(n_hari - 1, -1, -1)]
    tren = {t: [0, 0] for t in tanggal}
    for o in valid:
        t = o["waktu"].astimezone(WIB).date()
        if t in tren:
            if o["status"] == "SELESAI":
                tren[t][0] += nilai(o)
            tren[t][1] += 1

    jam = Counter(o["waktu"].astimezone(WIB).hour for o in valid)

    # Produk berkinerja rendah
    def rendah(kat):
        aktif = [p for p in d["produk"] if p["aktif"] and (not kat or p["kategori"] == kat)]
        if not aktif:
            return []
        id_valid_periode = {o["id"] for o in pesanan_periode if o["status"] != "DITOLAK"}
        q = Counter()
        for it in d["item"]:
            if it["order_id"] in id_valid_periode:
                q[it["product_id"]] += it["qty"]
        v = Counter(e["product_id"] for e in d["lihat"] if dalam(e["waktu"], awal))
        baris = [(p["nama"], q[p["id"]], v[p["id"]]) for p in aktif]
        k = math.ceil(0.2 * len(baris))
        batas = sorted(r[1] for r in baris)[k - 1]
        return sorted([r for r in baris if r[1] <= batas], key=lambda r: (r[1], -r[2], r[0]))

    if kategori:
        produk_rendah = rendah(kategori) if dihitung else []
    else:
        produk_rendah = rendah(None) if pesanan_periode else []

    # Menu terlaris (top_products): per id produk, nama dan kategori produk sekarang, urut porsi turun lalu nama
    info = {p["id"]: p for p in d["produk"]}
    porsi_id = Counter()
    for it in d["item"]:
        p = info.get(it["product_id"])
        if it["order_id"] in id_valid and p and (not kategori or p["kategori"] == kategori):
            porsi_id[it["product_id"]] += it["qty"]
    lihat_periode = Counter(e["product_id"] for e in d["lihat"] if dalam(e["waktu"], awal))
    top = sorted(((info[i]["nama"], q, lihat_periode[i]) for i, q in porsi_id.items()),
                 key=lambda r: (-r[1], r[0]))[:N_TERLARIS]
    tanggal_valid = [o["waktu"].astimezone(WIB).date().isoformat() for o in valid]

    n = len(dihitung)
    return {
        "total_orders": n,
        "pending_orders": sum(o["status"] == "MENUNGGU_KONFIRMASI" for o in dihitung),
        "completed_orders": sum(o["status"] == "SELESAI" for o in dihitung),
        "total_revenue": sum(nilai(o) for o in selesai),
        "rejection_rate": round(sum(o["status"] == "DITOLAK" for o in dihitung) / n * 100, 1) if n else 0.0,
        "terlaris": terlaris,
        "tren": [(t.isoformat(), tren[t][0], tren[t][1]) for t in tanggal],
        "jam": [jam.get(h, 0) for h in range(24)],
        "rendah": produk_rendah,
        "status": {s: sum(o["status"] == s for o in dihitung) for s in STATUS},
        "top": top,
        "tanggal": (min(tanggal_valid, default=None), max(tanggal_valid, default=None)),
        "_rendah_toko": rendah(None) if pesanan_periode else [],
        "_pesanan_toko": pesanan_periode,
    }


def pasangan_menu(d: dict, awal):
    """Pasangan produk berbeda dalam satu pesanan valid; kunci = id produk terurut."""
    id_valid = {o["id"] for o in d["pesanan"] if o["status"] != "DITOLAK" and dalam(o["waktu"], awal)}
    per_pesanan = defaultdict(dict)
    for it in d["item"]:
        if it["order_id"] in id_valid:
            per_pesanan[it["order_id"]][it["product_id"]] = it["nama"]
    jumlah, nama = Counter(), {}
    for prods in per_pesanan.values():
        ids = sorted(prods)
        for i in range(len(ids)):
            for j in range(i + 1, len(ids)):
                kunci = (ids[i], ids[j])
                jumlah[kunci] += 1
                nama.setdefault(kunci, (prods[ids[i]], prods[ids[j]]))
    urut = sorted(jumlah.items(), key=lambda x: (-x[1], nama[x[0]]))
    return [(nama[k], c) for k, c in urut]


def harapan_analisis(d: dict, days, now: datetime) -> dict:
    awal = awal_periode(days, now)
    valid = [o for o in d["pesanan"] if o["status"] != "DITOLAK" and dalam(o["waktu"], awal)]
    sel = Counter()
    for o in valid:
        w = o["waktu"].astimezone(WIB)
        sel[(HARI[w.weekday()], blok_waktu(w.hour))] += 1
    pasangan = pasangan_menu(d, awal)[:10]
    return {
        "heatmap": [(h, b, sel.get((h, b), 0)) for h in HARI for b in BLOK],
        "n_valid": len(valid),
        "pasangan": [(a, b, c, c >= MIN_PASANGAN) for (a, b), c in pasangan],
    }


def harapan_saran(d: dict, days, now: datetime) -> tuple:
    """Aturan saran (pertanyaan_bisnis.md bagian 5) untuk seluruh toko; mengembalikan (nomor aturan, kata kunci)."""
    awal = awal_periode(days, now)
    semua = [o for o in d["pesanan"] if dalam(o["waktu"], awal)]
    if not semua:
        return 1, ["Belum ada pesanan"]
    tolak = round(sum(o["status"] == "DITOLAK" for o in semua) / len(semua) * 100, 1)
    if tolak > MAKS_PENOLAKAN:
        return 2, [f"{tolak}%", "stok"]
    kuat = [p for p in pasangan_menu(d, awal) if p[1] >= MIN_PASANGAN]
    if kuat:
        (a, b), c = kuat[0]
        return 3, [a, b, f"{c} pesanan"]
    valid = [o for o in semua if o["status"] != "DITOLAK"]
    if valid:
        per_blok = Counter(blok_waktu(o["waktu"].astimezone(WIB).hour) for o in valid)
        top = max(per_blok.values())
        if top * 100 >= MIN_PERSEN_BLOK * len(valid):
            persen = math.floor(top * 100 / len(valid) + 0.5)
            return 4, [b for b in BLOK if per_blok[b] == top] + [f"{persen}%", f"{top} dari {len(valid)}"]
    rendah = harapan_ringkasan(d, days, None, now)["_rendah_toko"]
    if rendah:
        n, q, v = rendah[0]
        return 5, [n, f"{q} porsi", f"dilihat {v} kali"]
    return 6, ["belum tersedia"]


def harapan_7_hari(d: dict, mulai_ini: datetime, akhir_ini: datetime, mulai_lalu: datetime) -> dict:
    """Omzet = pesanan selesai; jumlah = pesanan valid dan pesanan selesai."""
    def total(a, b):
        os_ = [o for o in d["pesanan"] if o["status"] != "DITOLAK" and a <= o["waktu"] < b]
        sel = [o for o in os_ if o["status"] == "SELESAI"]
        return sum(o["total"] for o in sel), len(os_), len(sel)
    oi, ni, si = total(mulai_ini, akhir_ini)
    ol, nl, sl = total(mulai_lalu, mulai_ini)
    return {"current_revenue": oi, "current_valid_orders": ni, "previous_revenue": ol,
            "previous_valid_orders": nl, "revenue_change": oi - ol, "valid_orders_change": ni - nl,
            "current_completed_orders": si, "previous_completed_orders": sl}


def harapan_minggu_ini(d: dict, now: datetime) -> list:
    """week_trend: 7 hari penuh sampai kemarin + hari ini; omzet selesai, jumlah pesanan valid."""
    hari_ini = now.astimezone(WIB).date()
    tanggal = [hari_ini - timedelta(days=i) for i in range(7, -1, -1)]
    tren = {t: [0, 0] for t in tanggal}
    for o in d["pesanan"]:
        t = o["waktu"].astimezone(WIB).date()
        if o["status"] != "DITOLAK" and t in tren:
            tren[t][0] += o["total"] if o["status"] == "SELESAI" else 0
            tren[t][1] += 1
    return [(t.isoformat(), tren[t][0], tren[t][1], t == hari_ini) for t in tanggal]


# ---------------------------------------------------------------- API
def klien_api(db_path: Path, d: dict):
    os.environ["DATABASE_URL"] = f"sqlite:///{db_path.as_posix()}"
    sys.path.insert(0, str(ROOT / "backend"))
    import logging
    logging.disable(logging.CRITICAL)
    from fastapi.testclient import TestClient
    from app.common.security import create_access_token
    from app.main import app

    token = create_access_token({"sub": d["user_id"], "store_id": d["store_id"], "role": "SELLER"})
    klien = TestClient(app)
    kepala = {"Authorization": f"Bearer {token}"}

    def ambil(jalur, **param):
        param = {k: v for k, v in param.items() if v is not None}
        r = klien.get(f"/api/v1/analytics/seller/{jalur}", headers=kepala, params=param)
        r.raise_for_status()
        return r.json()
    return ambil


# ---------------------------------------------------------------- pencocokan
def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--db", required=True, type=Path, help="salinan database SQLite")
    ap.add_argument("--slug", default="reseller-contoh")
    args = ap.parse_args()
    db = args.db.resolve()
    if db.name == "procura.db":
        sys.exit("Pakai salinan database (nama selain procura.db), bukan database kerja.")

    d = baca_data(db, args.slug)
    api = klien_api(db, d)
    kategori = sorted({p["kategori"] for p in d["produk"] if p["kategori"]})
    hasil = []  # (ID, filter, yang dicek, cocok, keterangan)

    def cek(id_, filt, apa, cocok, ket=""):
        hasil.append((id_, filt, apa, bool(cocok), ket))

    now = datetime.now(timezone.utc)
    for days in PERIODE:
        for kat in [None] + kategori:
            filt = f"{days or 'semua'} hari / {kat or 'semua kategori'}"
            r = api("summary", days=days, category=kat)
            now = datetime.now(timezone.utc)
            h = harapan_ringkasan(d, days, kat, now)
            for f, id_ in [("total_orders", "A-01"), ("pending_orders", "A-01"), ("completed_orders", "A-01"),
                           ("total_revenue", "A-02"), ("rejection_rate", "A-03")]:
                cek(id_, filt, f, r[f] == h[f], f"API {r[f]} vs SQL {h[f]}")
            cek("A-04", filt, "top_selling_product", r["top_selling_product"] in h["terlaris"],
                f"API {r['top_selling_product']} vs SQL {sorted(map(str, h['terlaris']))}")
            tren_api = [(t["date"], t["sales"], t["orders_count"]) for t in r["sales_trend_7d"]]
            beda = [(a, b) for a, b in zip(tren_api, h["tren"]) if a != b]
            cek("A-05", filt, "sales_trend_7d", tren_api == h["tren"],
                f"{len(tren_api)} hari" + (f", beda pertama {beda[0]}" if beda else ""))
            jam_api = [x["count"] for x in sorted(r["busy_hours_distribution"], key=lambda x: x["hour"])]
            cek("A-06", filt, "busy_hours_distribution", jam_api == h["jam"], f"total {sum(jam_api)} vs {sum(h['jam'])}")
            rendah_api = [(x["product_name"], x["quantity"], x["view_count"]) for x in r["low_performing_products"]]
            cek("A-07", filt, "low_performing_products", rendah_api == h["rendah"],
                f"{len(rendah_api)} produk vs {len(h['rendah'])}")
            status_api = {x["status"]: x["count"] for x in r["status_counts"]}
            cek("A-11", filt, "status_counts", status_api == h["status"], f"API {status_api} vs SQL {h['status']}")
            top_api = [(x["product_name"], x["quantity"], x["view_count"]) for x in r["top_products"]]
            cek("A-12", filt, "top_products", top_api == h["top"], f"API {top_api} vs SQL {h['top']}")
            tgl_api = (r["first_order_date"], r["last_order_date"])
            cek("A-13", filt, "first/last_order_date", tgl_api == h["tanggal"], f"API {tgl_api} vs SQL {h['tanggal']}")

        # Ringkasan tanpa kategori untuk pembanding 7 hari dan saran (keduanya seluruh toko)
        r = api("summary", days=days)
        pc = r["period_comparison"]
        akhir_ini = awal_periode(1, datetime.now(timezone.utc))   # 00.00 WIB hari ini (eksklusif)
        mulai_ini = akhir_ini - timedelta(days=7)
        mulai_ini_api = datetime.fromisoformat(pc["current_start"])
        akhir_ini_api = datetime.fromisoformat(pc["current_end"])
        mulai_lalu_api = datetime.fromisoformat(pc["previous_start"])
        filt = f"{days or 'semua'} hari"
        cek("A-08", filt, "rentang 7 hari penuh", mulai_ini_api == mulai_ini and akhir_ini_api == akhir_ini
            and mulai_lalu_api == mulai_ini - timedelta(days=7)
            and datetime.fromisoformat(pc["previous_end"]) == mulai_ini,
            f"ini {mulai_ini_api.astimezone(WIB):%d-%m %H.%M}–{akhir_ini_api.astimezone(WIB):%d-%m %H.%M} WIB")
        h7 = harapan_7_hari(d, mulai_ini_api, akhir_ini_api, mulai_lalu_api)
        cek("A-08", filt, "angka 7 hari", all(pc[k] == v for k, v in h7.items()),
            f"API {pc['current_revenue']}/{pc['previous_revenue']} vs SQL {h7['current_revenue']}/{h7['previous_revenue']}")
        minggu_api = [(x["date"], x["sales"], x["orders_count"], x["is_today"]) for x in r["week_trend"]]
        minggu = harapan_minggu_ini(d, datetime.now(timezone.utc))
        cek("A-14", filt, "week_trend (8 hari)", minggu_api == minggu,
            f"{len(minggu_api)} hari, omzet {sum(x[1] for x in minggu_api)} vs {sum(x[1] for x in minggu)}")
        aturan, kata = harapan_saran(d, days, datetime.now(timezone.utc))
        cek("A-10", filt, f"saran (aturan {aturan})", all(k in r["actionable_insight"] for k in kata),
            r["actionable_insight"][:90])

        dd = api("deep-dive", days=days)
        ha = harapan_analisis(d, days, datetime.now(timezone.utc))
        heat_api = [(c["day_of_week"], c["time_slot"], c["order_count"]) for c in dd["heatmap"]]
        cek("A-09", filt, "heatmap 35 sel", sorted(heat_api) == sorted(ha["heatmap"]) and len(heat_api) == 35,
            f"total {sum(c[2] for c in heat_api)} = pesanan valid {ha['n_valid']}")
        pas_api = [(p["product_a_name"], p["product_b_name"], p["pair_count"], p["meets_combo_threshold"])
                   for p in dd["basket_cooccurrence"]]
        cek("A-09", filt, "pasangan menu (10 teratas)", pas_api == ha["pasangan"],
            f"{len(pas_api)} pasangan, ≥{MIN_PASANGAN}x: {sum(p[3] for p in pas_api)}")

    # ---- laporan
    lulus = sum(h[3] for h in hasil)
    print(f"Toko: {d['nama']} ({args.slug}) | {len(d['pesanan'])} pesanan, {len(d['produk'])} produk, "
          f"kategori: {', '.join(kategori)}")
    print(f"Waktu cek: {now.astimezone(WIB):%d-%m-%Y %H.%M} WIB | DB: {db.name}")
    print(f"Hasil: {lulus} dari {len(hasil)} cek cocok\n")
    per_id = defaultdict(lambda: [0, 0])
    for h in hasil:
        per_id[h[0]][0] += h[3]
        per_id[h[0]][1] += 1
    for id_ in sorted(per_id):
        print(f"  {id_}: {per_id[id_][0]}/{per_id[id_][1]}")
    gagal = [h for h in hasil if not h[3]]
    if gagal:
        print("\nTidak cocok:")
        for id_, filt, apa, _, ket in gagal:
            print(f"  {id_} | {filt} | {apa} | {ket}")
    return 0 if not gagal else 1


if __name__ == "__main__":
    sys.exit(main())
