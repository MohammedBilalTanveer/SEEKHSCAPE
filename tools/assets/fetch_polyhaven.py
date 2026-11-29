"""Fetch the CC0 Poly Haven textures and HDRI used by SEEKHSCAPE (reproducible).

Usage (any Python 3.10+, no extra packages):
    python tools/assets/fetch_polyhaven.py frontend/public/assets

Poly Haven assets are CC0 (https://polyhaven.com/license). Each download is recorded in
<out>/textures/MANIFEST.json with the asset id, maps, resolution and source URL.
"""
import json
import sys
import urllib.request
from pathlib import Path

# id -> role in the app. 1k maps keep each world's payload small (~1 MB per material).
TEXTURES = {
    "large_sandstone_blocks": "Pyramid core masonry (weathered limestone look, 'today' mode)",
    "sandstone_cracks": "Smooth casing-limestone base ('Old Kingdom' reconstruction mode), bedrock accents",
    "sandstone_blocks_08": "Pyramid passage walls (limestone blocks)",
    "granite_wall": "King's Chamber and coffer (granite)",
    "rock_face": "Subterranean Chamber (rough bedrock)",
    "aerial_sand": "Giza and Nile desert ground",
    "red_bricks_04": "Mohenjo-daro baked brick",
    "rustic_stone_wall": "Dholavira stone masonry",
    "old_sandstone_02": "Sanchi stupa sandstone",
    "dry_ground_01": "Mohenjo-daro and Dholavira street and plain earth",
    "wood_table_001": "Science lab worktops and stools",
    "white_plaster_02": "Science lab walls",
    "floor_tiles_06": "Science lab floor",
    "rocky_terrain_02": "Geography field trips: slopes, rock and high ground",
    "aerial_grass_rock": "Geography field trips: plains and forested slopes; Sanchi hilltop",
}
MAPS = {"Diffuse": "diffuse", "nor_gl": "normal"}
HDRI = "hilly_terrain_01_puresky"
UA = {"User-Agent": "seekhscape-asset-fetch/1.0"}


def get_json(url: str) -> dict:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return json.load(r)


def download(url: str, dest: Path) -> int:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        data = r.read()
    dest.write_bytes(data)
    return len(data)


def main(out: Path, only: list[str]) -> None:
    """With ids after the output folder, only those textures are fetched and merged into the manifest."""
    manifest_path = out / "textures" / "MANIFEST.json"
    manifest = {"licence": "CC0 1.0 (https://polyhaven.com/license)", "source": "https://polyhaven.com", "textures": {}, "hdri": {}}
    if only and manifest_path.exists():
        manifest = json.loads(manifest_path.read_text())
    for tid, role in TEXTURES.items():
        if only and tid not in only:
            continue
        files = get_json(f"https://api.polyhaven.com/files/{tid}")
        entry = {"role": role, "page": f"https://polyhaven.com/a/{tid}", "resolution": "1k", "maps": {}}
        for key, name in MAPS.items():
            url = files[key]["1k"]["jpg"]["url"]
            size = download(url, out / "textures" / tid / f"{name}.jpg")
            entry["maps"][name] = {"file": f"textures/{tid}/{name}.jpg", "url": url, "bytes": size}
        manifest["textures"][tid] = entry
        print("ok", tid)
    if only:
        manifest_path.write_text(json.dumps(manifest, indent=2))
        return
    files = get_json(f"https://api.polyhaven.com/files/{HDRI}")
    url = files["hdri"]["1k"]["hdr"]["url"]
    size = download(url, out / "hdri" / f"{HDRI}_1k.hdr")
    manifest["hdri"][HDRI] = {"file": f"hdri/{HDRI}_1k.hdr", "url": url, "bytes": size, "page": f"https://polyhaven.com/a/{HDRI}", "role": "Daylight sky lighting for outdoor scenes"}
    (out / "textures").mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, indent=2))
    print("ok hdri", HDRI)


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else "frontend/public/assets"), sys.argv[2:])
