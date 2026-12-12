"""Pencetak tabel Markdown untuk README (koma desimal)."""

def fmt(x, digits):
    return f"{x:.{digits}f}".replace(".", ",")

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