"""Pembaca procura.db (satu toko) -> struktur yang sama dengan prepare_data()."""
import sqlite3
import pandas as pd
from recsys import config
from recsys.data import check_no_leakage


def prepare_data_db(db_path, store_id, test_ratio=0.2):
    con = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)   # read-only
    try:
        q = lambda sql: pd.read_sql(sql, con, params=(store_id,))
        products = q("select * from products where store_id=?")
        orders = q("select * from orders where store_id=?")
        items = q("select oi.* from order_items oi join orders o on o.id=oi.order_id where o.store_id=?")
        events = q("select * from event_interaksi where store_id=?")
    finally:
        con.close()

    orders["created_at"] = pd.to_datetime(orders["created_at"])
    events["created_at"] = pd.to_datetime(events["created_at"])

    valid = orders[orders["status"] != "DITOLAK"].sort_values("created_at")
    n_test = max(1, round(len(valid) * test_ratio))
    train_orders, test_orders = valid.iloc[:-n_test], valid.iloc[-n_test:]
    cutoff = test_orders["created_at"].iloc[0]
    test_sessions = set(test_orders["sesi_id"])

    link = valid[["id", "sesi_id", "created_at"]].rename(columns={"id": "order_id"})
    buys = items[["order_id", "product_id"]].merge(link, on="order_id")
    train_purchases = buys[buys["order_id"].isin(set(train_orders["id"]))]
    test_purchases = buys[buys["order_id"].isin(set(test_orders["id"]))]
    train_events = events[(events["created_at"] < cutoff) & ~events["sesi_id"].isin(test_sessions)]
    check_no_leakage(train_purchases, train_events, test_purchases, cutoff)

    ev_by_sesi = {s: g for s, g in events.groupby("sesi_id")}
    order_time = test_orders.groupby("sesi_id")["created_at"].min().to_dict()
    cases = []
    for sesi, g in test_purchases.groupby("sesi_id"):
        ids = list(dict.fromkeys(g["product_id"]))
        for target in ids:
            others = [p for p in ids if p != target]
            context = {p: config.PURCHASE_WEIGHT for p in others}
            sesi_ev = ev_by_sesi.get(sesi, events.iloc[0:0])
            sesi_ev = sesi_ev[sesi_ev["created_at"] < order_time[sesi]]   # hanya event sebelum pesanan
            for _, e in sesi_ev.iterrows():
                if e["product_id"] != target:        # event produk target dibuang
                    w = config.EVENT_WEIGHTS[e["jenis"]]
                    context[e["product_id"]] = context.get(e["product_id"], 0) + w
            cases.append({"sesi_id": sesi, "store_id": store_id, "target": target,
                          "context": context, "owned": others})

    stores = pd.DataFrame({"id": [store_id], "name": ["Toko seeder (8 menu)"]})
    return {"products": products, "stores": stores, "cutoff": cutoff,
            "train_purchases": train_purchases, "test_purchases": test_purchases,
            "train_events": train_events, "events": events, "cases": cases}