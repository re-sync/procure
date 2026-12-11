from recsys import features, models, evaluation
from db_loader import prepare_data_db

STORE = "eb823b48-c80c-41de-8420-537ae27b2e8f"
d = prepare_data_db(r"..\backend\seed_work.db", STORE)
products, cases = d["products"], d["cases"]
product_ids = list(products["id"])
print("cutoff:", d["cutoff"], "| soal:", len(cases), "| produk:", len(product_ids))

interactions = features.build_interactions(d["train_purchases"], d["train_events"])
matrix = features.build_matrix(interactions, product_ids)
print("matriks:", matrix.shape)

rank = models.build_popularity(d["train_purchases"], products)
rec_pop = models.make_popularity_recommender(rank)

recs = {"Popularitas": rec_pop}
for n in [2, 4, None]:
    s = models.build_item_similarity(matrix, n_neighbors=n)
    label = "semua" if n is None else n
    recs[f"Cosine (tetangga={label})"] = models.make_cosine_recommender(s, product_ids, products, fallback=rec_pop)
for n in [2, 4, 6]:
    m = models.build_svd(matrix, n_components=n)
    recs[f"SVD (n={n})"] = models.make_svd_recommender(m, product_ids, products, fallback=rec_pop)

cond = models.build_cooccurrence(d["train_purchases"], product_ids)
recs["Co-occurrence P(B/A)"] = models.make_cosine_recommender(
    cond.T, product_ids, products, fallback=rec_pop)

store_names = dict(zip(d["stores"]["id"], d["stores"]["name"]))
table = evaluation.compare_models(cases, recs, products, ks=[2, 4], store_names=store_names)
print(table[table["cakupan"] == "Gabungan"].to_string(index=False))

from table_md import to_markdown
print(to_markdown(table, "Gabungan"))