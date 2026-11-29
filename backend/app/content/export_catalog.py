"""Write the public learning catalogue to frontend/src/content/catalog.json (offline copy for the browser).

Run from backend/: python -m app.content.export_catalog
"""
import json
import pathlib

from app.content.catalog import public_catalog

OUT = pathlib.Path(__file__).resolve().parents[3] / "frontend" / "src" / "content" / "catalog.json"

if __name__ == "__main__":
    OUT.write_text(json.dumps(public_catalog(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {OUT}")
