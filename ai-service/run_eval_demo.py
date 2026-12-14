"""Evaluasi toko demo (database tim Full Stack). Konfigurasi tidak disetel ulang."""
import os

from recsys import features, models, evaluation
from db_loader import prepare_data_db
from table_md import to_markdown

STORE = "4e2d5c76-251c-4c97-ba1e-cf77f5d4fe2f"
DB = os.path.expanduser(r"~\pizza-gaza-recsys-demo.sqlite")

d = prepare_data_db(DB, STORE)
d["stores"] = d["stores"].assign(name="Pizza Gaza (demo)")   # label bawaan loader salah untuk toko ini
products, cases = d["products"], d["cases"]
product_ids = list(products["id"])
print("cutoff:", d["cutoff"], "| soal:", len(cases), "| produk:", len(product_ids))

interactions = features.build_interactions(d["train_purchases"], d["train_events"])
matrix = features.build_matrix(interactions, product_ids)
print("matriks:", matrix.shape)

rank = models.build_popularity(d["train_purchases"], products)
rec_pop = models.make_popularity_recommender(rank)
sim = models.build_item_similarity(matrix, n_neighbors=4)
recs = {
    "Popularitas": rec_pop,
    "Cosine (tetangga=4)": models.make_cosine_recommender(sim, product_ids, products, fallback=rec_pop),
}

store_names = dict(zip(d["stores"]["id"], d["stores"]["name"]))
table = evaluation.compare_models(cases, recs, products, ks=[2, 4], store_names=store_names)
print(table[table["cakupan"] == "Gabungan"].to_string(index=False))
print(to_markdown(table, "Gabungan"))