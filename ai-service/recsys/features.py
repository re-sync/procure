"""Membangun matriks sesi x produk berbobot dari data latih."""
import pandas as pd

from . import config


def build_interactions(
    train_purchases: pd.DataFrame,
    train_events: pd.DataFrame,
    event_weights: dict[str, int] = config.EVENT_WEIGHTS,
    purchase_weight: int = config.PURCHASE_WEIGHT,
) -> pd.DataFrame:
    """Gabungkan event dan pembelian latih jadi satu daftar (sesi, produk, bobot)."""
    events = train_events[["sesi_id", "product_id"]].copy()
    events["weight"] = train_events["jenis"].map(event_weights)
    if events["weight"].isna().any():
        raise ValueError("ada jenis event yang tidak punya bobot")

    buys = train_purchases[["sesi_id", "product_id"]].copy()
    buys["weight"] = purchase_weight
    return pd.concat([events, buys], ignore_index=True)


def build_matrix(interactions: pd.DataFrame, product_ids: list[str]) -> pd.DataFrame:
    """Matriks sesi x produk. Kolom selalu sama dengan product_ids (produk tanpa data = 0)."""
    matrix = interactions.pivot_table(
        index="sesi_id", columns="product_id",
        values="weight", aggfunc="sum", fill_value=0,
    )
    return matrix.reindex(columns=product_ids, fill_value=0)