from pathlib import Path
import json
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from app.main import app  # noqa: E402

(root / "client/openapi.json").write_text(
    json.dumps(app.openapi(), indent=2), encoding="utf-8"
)
