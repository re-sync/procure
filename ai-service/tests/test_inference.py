"""Tes inferensi memakai artefak mini buatan sendiri."""
import pytest

from recsys import inference


@pytest.fixture
def mini(monkeypatch):
    """Satu toko, 3 produk. a mirip b (0.8), a mirip c (0.1), b mirip c (0.0)."""
    ids = ["a", "b", "c"]
    stores = {
        "s1": {
            "product_ids": ids,
            "index": {p: i for i, p in enumerate(ids)},
            "similarity": inference.np.array([
                [0.0, 0.8, 0.1],
                [0.8, 0.0, 0.0],
                [0.1, 0.0, 0.0],
            ]),
            "popularity": ["c", "b", "a"],
        }
    }
    monkeypatch.setattr(inference, "_STORES", stores)


def test_toko_tak_dikenal_keyerror(mini):
    with pytest.raises(KeyError):
        inference.recommend("s9", 4, [], [], [])


def test_artefak_belum_termuat_runtimeerror(monkeypatch):
    monkeypatch.setattr(inference, "_STORES", None)
    with pytest.raises(RuntimeError):
        inference.recommend("s1", 4, [], [], [])


def test_tanpa_riwayat_popularitas(mini):
    strategy, hasil = inference.recommend("s1", 2, [], [], [])
    assert strategy == "POPULARITY_FALLBACK"
    assert [p for p, _ in hasil] == ["c", "b"]


def test_dengan_riwayat_pakai_cosine(mini):
    ev = [{"product_id": "a", "jenis": "VIEW"}]
    strategy, hasil = inference.recommend("s1", 4, ev, [], [])
    assert strategy == "ITEM_BASED_COSINE"
    assert [p for p, _ in hasil][:2] == ["b", "c"]   # b: 0.8, c: 0.1


def test_produk_dibeli_dan_exclude_dibuang(mini):
    ev = [{"product_id": "a", "jenis": "VIEW"}]
    _, hasil = inference.recommend("s1", 4, ev, ["b"], ["c"])
    assert "b" not in [p for p, _ in hasil]
    assert "c" not in [p for p, _ in hasil]


def test_produk_tak_dikenal_diabaikan(mini):
    ev = [{"product_id": "zzz", "jenis": "VIEW"}]
    strategy, hasil = inference.recommend("s1", 2, ev, ["yyy"], [])
    assert strategy == "POPULARITY_FALLBACK"          # konteks kosong setelah diabaikan
    assert len(hasil) == 2


def test_k_membatasi_jumlah(mini):
    _, hasil = inference.recommend("s1", 1, [], [], [])
    assert len(hasil) == 1

def test_skor_nol_diurutkan_menurut_popularitas(mini):
    # VIEW b: a berskor 0.8, sedangkan b dan c sama-sama 0.
    # popularitas ["c", "b", "a"], jadi c harus mendahului b.
    ev = [{"product_id": "b", "jenis": "VIEW"}]
    _, hasil = inference.recommend("s1", 3, ev, [], [])
    assert [p for p, _ in hasil] == ["a", "c", "b"]