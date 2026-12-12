"""Skrip kerja: evaluasi baseline, Model 1, Model 2."""
from recsys import data as data_mod, features, models, evaluation

d = data_mod.prepare_data()          # ASUMSI: mengembalikan dict (lihat catatan di bawah)
products = d["products"]
cases = d["cases"]

product_ids = list(products["id"])
interactions = features.build_interactions(d["train_purchases"], d["train_events"])
matrix = features.build_matrix(interactions, product_ids)
print("matriks:", matrix.shape)      # harus (258, 121)

# baseline
rank = models.build_popularity(d["train_purchases"], products)
rec_pop = models.make_popularity_recommender(rank)

# Model 1: cosine, tanpa batas tetangga (= Chat 1) + dua konfigurasi tuning
sim = models.build_item_similarity(matrix)
recs = {
    "Popularitas": rec_pop,
    "Item-based cosine (semua)": models.make_cosine_recommender(
        sim, product_ids, products, fallback=rec_pop),
}

for n in [10, 30]:
    s = models.build_item_similarity(matrix, n_neighbors=n)
    recs[f"Cosine (tetangga={n})"] = models.make_cosine_recommender(
        s, product_ids, products, fallback=rec_pop)

# Model 2: SVD, tiga nilai n_components
for n in [5, 10, 20]:
    m = models.build_svd(matrix, n_components=n)
    recs[f"SVD (n={n})"] = models.make_svd_recommender(
        m, product_ids, products, fallback=rec_pop)

table = evaluation.compare_models(cases, recs, products, ks=[2, 4])
print(table[table["cakupan"] == "Gabungan"].to_string(index=False))

store_names = dict(zip(d["stores"]["id"], d["stores"]["name"]))
print(store_names)

table = evaluation.compare_models(cases, recs, products, ks=[2, 4], store_names=store_names)
print(table.to_string(index=False))

def fmt(x, digits):
    return f"{x:.{digits}f}".replace(".", ",")   # koma desimal, gaya Indonesia


def to_markdown(table, scope, ks=(2, 4)):
    sub = table[table["cakupan"] == scope]
    n = int(sub["n_kasus"].iloc[0])
    cols = []
    for k in ks:
        cols += [f"Hit@{k}", f"Precision@{k}"]
    lines = [f"**{scope}** ({n} soal)", "",
             "| Model | " + " | ".join(cols) + " |",
             "|" + "---|" * (len(cols) + 1)]
    for model in sub["model"].unique():
        cells = []
        for k in ks:
            r = sub[(sub["model"] == model) & (sub["k"] == k)].iloc[0]
            hit_txt = f"{r['hit']:g}".replace(".", ",")
            cells.append(f"{hit_txt} ({fmt(r['hit_rate'] * 100, 1)}%)")
            cells.append(f"{fmt(r['precision'] * 100, 2)}%")
        lines.append(f"| {model} | " + " | ".join(cells) + " |")
    return "\n".join(lines)


for scope in table["cakupan"].unique():
    print(to_markdown(table, scope))
    print()