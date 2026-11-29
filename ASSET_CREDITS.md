# Asset credits and licences

## Bundled 3D assets and textures

The prototype bundles **no third-party 3D models (no GLB/glTF), fonts or audio**. Since Stage 16 it bundles CC0 PBR textures, one CC0 HDRI, public-domain Natural Earth imagery and derived elevation grids (listed below). Every file is served from `frontend/public/assets/`; nothing is hot-linked at runtime.

### CC0 textures and HDRI (Poly Haven)

Downloaded by `tools/assets/fetch_polyhaven.py` (1k JPG diffuse + OpenGL normal). Manifest with source URLs and byte sizes: `frontend/public/assets/textures/MANIFEST.json`. Licence: CC0 1.0 (https://polyhaven.com/license). Not modified.

| Asset id | Used for |
|---|---|
| `large_sandstone_blocks` | Exposed pyramid core masonry (Giza "today") |
| `sandstone_cracks` | Smooth casing (Khafre's surviving top, Old Kingdom view), Sphinx, pyramid floors, Sanchi dome and medhi |
| `sandstone_blocks_08` | Pyramid passage walls, causeway, mastabas, Dholavira castle, Sanchi gateways |
| `granite_wall` | King's Chamber and antechamber, Menkaure's granite courses, Valley Temple |
| `rock_face` | Subterranean Chamber (bedrock) |
| `aerial_sand` | Ground at Giza, Dholavira and Sanchi |
| `red_bricks_04` | Mohenjo-daro fired brick, Ashoka's brick stupa at Sanchi |
| `rustic_stone_wall` | Dholavira walls, dams and reservoirs |
| `old_sandstone_02` | Sanchi railing and harmika |
| HDRI `hilly_terrain_01_puresky` (1k .hdr) | Sky and image-based daylight in Giza, Mohenjo-daro, Dholavira and Sanchi |

### Imagery and elevation (Geography and Giza ground)

| File | Source | Licence |
|---|---|---|
| `assets/geography/earth_ne2_4096.jpg` (globe base) and terrain imagery crops | Natural Earth II with Shaded Relief and Water, 1:50m | Public domain (Natural Earth) |
| `assets/geography/terrain/{india,himalaya,western-ghats,giza}.bin/.json` | Terrain Tiles (Tilezen/Mapzen) on AWS Open Data, terrarium encoding, resampled by `tools/geodata/build_terrain.py` | Attribution required: "SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey; ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration" (shown in the app next to the terrain) |

| Asset | Source | Licence | Notes |
|---|---|---|---|
| Lab room, workbench, cabinets, shelves, glassware, windows, plant, stools | Original procedural Three.js geometry (`frontend/src/components/lab/LabEnvironment.tsx`) | MIT (this repo) | Temporary stand-in for Blender `lab_room.glb` / `workbench.glb` |
| Battery, knife switch, bulb, terminals | Original procedural geometry (`frontend/src/components/lab/electricity/`) | MIT (this repo) | Terminal anchors are defined in `features/circuit/layout.ts` so GLBs can replace them |
| Wires | Generated at runtime with `CatmullRomCurve3` + `TubeGeometry` | MIT (this repo) | |
| "Chirag" lab companion robot | Original procedural geometry (`LabAssistant.tsx`) | MIT (this repo) | |
| Wood, floor tile, bench mat, battery label, whiteboard, safety poster textures | Drawn at runtime on HTML canvas (`textures.ts`) | MIT (this repo) | No image files |
| Environment lighting (Electricity Lab, Workshop) | Generated locally with Drei `<Environment>` + `<Lightformer>` | n/a | The history worlds use the CC0 HDRI above |
| Circuit Workshop parts: resistor (colour bands), rheostat, LED, fuse, ammeter, voltmeter with live display | Original procedural geometry (`frontend/src/components/workshop/WorkshopParts.tsx`) | MIT (this repo) | Named terminal anchors in `TERMINAL_OFFSETS` |
| Giza Plateau (terrain mesh, pyramids as cardinal-aligned frustums, Sphinx, causeway, temples, mastabas, workers' town outline) | Original procedural geometry (`frontend/src/components/history/GizaWorld.tsx`) with the CC0 textures above | MIT (this repo) | Monuments placed from published coordinates; see DATA_SOURCES.md |
| Great Pyramid section and solid-slab interior, Nile valley | Original procedural geometry (`EgyptScenes.tsx`) with CC0 textures | MIT (this repo) | Schematic, from published section figures |
| Mohenjo-daro city block and artefacts | Original procedural geometry (`IndusScene.tsx`) with CC0 brick texture | MIT (this repo) | Simplified; the seal motif and signs are illustrative, not real Indus signs |
| Dholavira and Sanchi | Original procedural geometry (`frontend/src/components/history/SiteScenes.tsx`) with CC0 textures | MIT (this repo) | Simplified massing models; carvings are not reproduced |
| Earth globe | Natural Earth II raster (base) + overlay drawn at runtime from Natural Earth vectors | Public domain data; code MIT | |
| Icons | [lucide-react](https://lucide.dev) | ISC | npm dependency |
| Favicon | Original SVG (`frontend/public/favicon.svg`) | MIT (this repo) | |

## Asset manifest

`frontend/src/features/assets/assetManifest.ts` maps every stable model id to its procedural component, its named anchors and an (empty) GLB slot. **No GLB files are bundled yet.** Blender was not available in the build environment, so no `.blend` or `.glb` exists in this repository. The models still needed are listed in `docs/BLENDER_ASSET_BRIEF.md`.

## Planned asset sources (not yet used)

If Blender GLB assets are added later, record each one here (creator, URL, licence, modifications) before committing it. Candidate sources: Poly Haven (CC0), ambientCG (CC0), Sketchfab (per-model licence; check each one), Fab (per-pack licence).

## Software dependencies

Open-source npm and PyPI packages are used under their own licences (MIT, BSD, Apache-2.0, ISC). See `frontend/package.json` and `backend/requirements.txt`.
