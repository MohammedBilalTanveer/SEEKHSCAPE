"""Write the bundled offline copy of the lessons, rubrics and electricity missions used when the API is unreachable.

Usage (from the repository root): backend/.venv/Scripts/python tools/content/export_offline.py
backend/app/tests/test_worlds.py fails if the committed copy is out of date.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
OUT = ROOT / "frontend" / "src" / "content" / "offline" / "lessons.json"


def snapshot() -> dict:
    from app.content.lessons import LESSONS
    from app.services.mission_service import list_missions

    return {
        "lessons": {k: v.model_dump() for k, v in LESSONS.items()},
        "missions": [m.model_dump(mode="json") for m in list_missions()],
    }


if __name__ == "__main__":
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(snapshot(), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(OUT, OUT.stat().st_size)
