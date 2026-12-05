"""Parameter pusat modul rekomendasi. Ubah nilai di sini, bukan di dalam fungsi."""
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_PATH = REPO_ROOT / "analytics" / "data" / "synthetic_dataset.json"

TEST_RATIO = 0.2                              # porsi pesanan terbaru untuk uji
EVENT_WEIGHTS = {"VIEW": 1, "ADD_TO_CART": 3}
PURCHASE_WEIGHT = 5                           # per baris item pesanan, quantity tidak dikali
K_LIST = [2, 4]                               # k yang dilaporkan (UI menampilkan 4)
EXCLUDED_ORDER_STATUS = "DITOLAK"             # pembeliannya dibuang, event-nya dipertahankan