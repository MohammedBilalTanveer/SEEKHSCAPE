"""Offline geodata pipeline for SEEKHSCAPE (reproducible; outputs are committed, raw inputs are not).

Requirements: Python 3.10+, `pip install pillow numpy` (see tools/geodata/requirements.txt).

Usage:
    python tools/geodata/build_terrain.py --ne2 <path to NE2_50M_SR_W.zip or .tif> --out frontend/public/assets/geography --cache <tile cache dir>

Inputs
  * Elevation: Tilezen/Mapzen "Terrain Tiles" (terrarium PNG, Web Mercator) on the AWS Open Data registry
    (https://registry.opendata.aws/terrain-tiles/). Global sources include SRTM, GMTED2010 (USGS) and ETOPO1 (NOAA).
    Decode: metres = R*256 + G + B/256 - 32768. These are radar/compiled DEM-type products, NOT survey grade.
  * Imagery: Natural Earth II with Shaded Relief and Water, 1:50m (public domain, naturalearthdata.com).

Outputs (per region)
  <region>.bin   little-endian int16 elevation grid (metres), row 0 = north, lat/lon (equirectangular) grid
  <region>.json  bounds, size, min/max, source, resolution and limitations
  <region>.jpg   Natural Earth II colour crop for the same bounds (draped on the terrain)
  earth_ne2_4096.jpg  global equirectangular texture for the globe
"""
import argparse
import io
import json
import math
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
TILE_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"

REGIONS = {
    # id: (west, east, south, north, zoom, width, height, title)
    "india": (66.0, 98.0, 5.0, 37.0, 6, 512, 512, "India overview"),
    "himalaya": (76.0, 96.0, 25.0, 36.0, 7, 640, 352, "Central and Eastern Himalaya with the Ganga plain"),
    "western-ghats": (72.0, 80.0, 8.0, 21.0, 7, 256, 416, "Western Ghats and Deccan Plateau"),
    "giza": (31.118, 31.148, 29.965, 29.988, 14, 104, 84, "Giza Plateau"),
}


# Walkable field-trip patches (about 13 km across, zoom 12, ~52 m grid). Built with --fields; elevation only.
FIELD = 0.06
FIELDS = {
    # id: (centre lon, centre lat, title)
    "field-gaumukh": (79.075, 30.930, "Gaumukh and the Bhagirathi headwaters"),
    "field-devprayag": (78.598, 30.146, "Devprayag: the Bhagirathi and Alaknanda meet"),
    "field-haridwar": (78.170, 29.960, "Haridwar: the Ganga leaves the Himalaya"),
    "field-varanasi": (83.020, 25.300, "Varanasi: the Ganga on the plain"),
    "field-sundarbans": (88.900, 21.900, "Sundarbans: the delta"),
    "field-ghats": (75.080, 13.520, "Western Ghats near Agumbe"),
    "field-thar": (70.560, 26.830, "Thar Desert near Sam"),
    "field-deccan": (76.000, 17.000, "Deccan Plateau"),
}


def build_fields(out: Path, cache: Path):
    for rid, (lon, lat, title) in FIELDS.items():
        dlon = FIELD / math.cos(math.radians(lat))
        build_region(rid, (lon - dlon, lon + dlon, lat - FIELD, lat + FIELD, 12, 257, 257, title), cache, out / "terrain", None)


def lonlat_to_tile_px(lon, lat, z):
    n = 2 ** z
    x = (lon + 180.0) / 360.0 * n
    lat_r = np.radians(lat)
    y = (1.0 - np.log(np.tan(lat_r) + 1.0 / np.cos(lat_r)) / math.pi) / 2.0 * n
    return x * 256.0, y * 256.0


def fetch_tile(z, x, y, cache: Path) -> np.ndarray:
    f = cache / f"{z}_{x}_{y}.png"
    if not f.exists():
        req = urllib.request.Request(TILE_URL.format(z=z, x=x, y=y), headers={"User-Agent": "seekhscape-geodata/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            f.write_bytes(r.read())
    rgb = np.asarray(Image.open(f).convert("RGB"), dtype=np.float64)
    return rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768


def build_region(rid, spec, cache: Path, out: Path, ne2: Image.Image):
    west, east, south, north, z, w, h, title = spec
    lons = west + (np.arange(w) + 0.5) * (east - west) / w
    lats = north - (np.arange(h) + 0.5) * (north - south) / h
    LON, LAT = np.meshgrid(lons, lats)
    px, py = lonlat_to_tile_px(LON, LAT, z)
    tx0, ty0 = int(px.min() // 256), int(py.min() // 256)
    tx1, ty1 = int(px.max() // 256), int(py.max() // 256)
    mosaic = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256))
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = fetch_tile(z, tx, ty, cache)
    # bilinear sample of the mosaic at each lat/lon grid point
    mx, my = px - tx0 * 256 - 0.5, py - ty0 * 256 - 0.5
    x0 = np.clip(np.floor(mx).astype(int), 0, mosaic.shape[1] - 2)
    y0 = np.clip(np.floor(my).astype(int), 0, mosaic.shape[0] - 2)
    fx, fy = np.clip(mx - x0, 0, 1), np.clip(my - y0, 0, 1)
    v = (mosaic[y0, x0] * (1 - fx) * (1 - fy) + mosaic[y0, x0 + 1] * fx * (1 - fy) + mosaic[y0 + 1, x0] * (1 - fx) * fy + mosaic[y0 + 1, x0 + 1] * fx * fy)
    elev = np.round(v).astype("<i2")
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{rid}.bin").write_bytes(elev.tobytes())

    if ne2 is not None:
        # matching colour crop from Natural Earth II (equirectangular, 360 x 180 degrees)
        W, H = ne2.size
        box = (int((west + 180) / 360 * W), int((90 - north) / 180 * H), int(math.ceil((east + 180) / 360 * W)), int(math.ceil((90 - south) / 180 * H)))
        crop = ne2.crop(box)
        tex_w = min(1024, max(256, crop.size[0] * 2))
        tex_h = max(64, round(tex_w * (north - south) / (east - west)))
        crop.resize((tex_w, tex_h), Image.LANCZOS).save(out / f"{rid}.jpg", quality=85)

    deg = (east - west) / w
    meta = {
        "id": rid,
        "title": title,
        "bounds": {"west": west, "east": east, "south": south, "north": north},
        "width": w,
        "height": h,
        "format": "int16 little-endian, metres, row 0 = north, equirectangular lat/lon grid",
        "min_m": int(elev.min()),
        "max_m": int(elev.max()),
        "grid_spacing_deg": round(deg, 5),
        "grid_spacing_m_approx": round(deg * 111_320 * math.cos(math.radians((north + south) / 2))),
        "source_zoom": z,
        "elevation_source": "Terrain Tiles (Tilezen/Mapzen) via AWS Open Data, terrarium encoding. Underlying data for this area: SRTM and GMTED2010 (USGS), ETOPO1 (NOAA).",
        "elevation_limitations": "Radar-derived/compiled elevation (surface-model type: may include vegetation/buildings); resampled; heights in metres relative to mean sea level as delivered by the source; vertical datum not stated by the tile service; not survey or navigation grade.",
        "imagery_source": "Natural Earth II with Shaded Relief and Water, 1:50m (public domain)" if ne2 is not None else "none (elevation only)",
        "attribution": "SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey; ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration; Terrain Tiles accessed 2026-11-29 from https://registry.opendata.aws/terrain-tiles; imagery Natural Earth.",
        "processed": "2026-11-29 by tools/geodata/build_terrain.py",
    }
    (out / f"{rid}.json").write_text(json.dumps(meta, indent=2))
    print(rid, elev.shape, meta["min_m"], meta["max_m"], f"~{meta['grid_spacing_m_approx']} m spacing")


def load_ne2(path: Path) -> Image.Image:
    if path.suffix == ".zip":
        with zipfile.ZipFile(path) as z:
            name = next(n for n in z.namelist() if n.lower().endswith(".tif"))
            return Image.open(io.BytesIO(z.read(name))).convert("RGB")
    return Image.open(path).convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ne2")
    ap.add_argument("--fields", action="store_true", help="build only the walkable field-trip patches (no --ne2 needed)")
    ap.add_argument("--out", required=True)
    ap.add_argument("--cache", required=True)
    a = ap.parse_args()
    out, cache = Path(a.out), Path(a.cache)
    cache.mkdir(parents=True, exist_ok=True)
    if a.fields:
        build_fields(out, cache)
        return
    ne2 = load_ne2(Path(a.ne2))
    out.mkdir(parents=True, exist_ok=True)
    ne2.resize((4096, 2048), Image.LANCZOS).save(out / "earth_ne2_4096.jpg", quality=85)
    print("globe texture", ne2.size, "-> 4096x2048")
    for rid, spec in REGIONS.items():
        build_region(rid, spec, cache, out / "terrain", ne2)


if __name__ == "__main__":
    main()
