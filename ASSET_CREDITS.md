# Asset credits and licences

## Bundled 3D assets and textures

The prototype bundles **no third-party 3D models, HDRIs, textures, fonts, images or audio**.

| Asset | Source | Licence | Notes |
|---|---|---|---|
| Lab room, workbench, cabinets, shelves, glassware, windows, plant, stools | Original procedural Three.js geometry (`frontend/src/components/lab/LabEnvironment.tsx`) | MIT (this repo) | Temporary stand-in for Blender `lab_room.glb` / `workbench.glb` |
| Battery, knife switch, bulb, terminals | Original procedural geometry (`frontend/src/components/lab/electricity/`) | MIT (this repo) | Terminal anchors are defined in `features/circuit/layout.ts` so GLBs can replace them |
| Wires | Generated at runtime with `CatmullRomCurve3` + `TubeGeometry` | MIT (this repo) | |
| "Chirag" lab companion robot | Original procedural geometry (`LabAssistant.tsx`) | MIT (this repo) | |
| Wood, floor tile, bench mat, battery label, whiteboard, safety poster textures | Drawn at runtime on HTML canvas (`textures.ts`) | MIT (this repo) | No image files |
| Environment lighting | Generated locally with Drei `<Environment>` + `<Lightformer>` | n/a | No HDRI download |
| Circuit Workshop parts: resistor (colour bands), rheostat, LED, fuse, ammeter, voltmeter with live display | Original procedural geometry (`frontend/src/components/workshop/WorkshopParts.tsx`) | MIT (this repo) | Named terminal anchors in `TERMINAL_OFFSETS` |
| Giza Plateau, Great Pyramid section and interior passages, Nile valley | Original procedural geometry (`frontend/src/components/history/EgyptScenes.tsx`) | MIT (this repo) | Schematic reconstruction from published figures; see DATA_SOURCES.md |
| Indus Valley city block and artefacts | Original procedural geometry (`frontend/src/components/history/IndusScene.tsx`) | MIT (this repo) | Simplified reconstruction; the seal motif and signs are illustrative, not real Indus signs |
| Earth globe texture | Drawn at runtime from Natural Earth data | Data: public domain (Natural Earth). Code: MIT | No image tiles |
| Icons | [lucide-react](https://lucide.dev) | ISC | npm dependency |
| Favicon | Original SVG (`frontend/public/favicon.svg`) | MIT (this repo) | |

## Asset manifest

`frontend/src/features/assets/assetManifest.ts` maps every stable model id to its procedural component, its named anchors and an (empty) GLB slot. **No GLB files are bundled yet.** Blender was not available in the build environment.

## Planned asset sources (not yet used)

If Blender GLB assets are added later, record each one here (creator, URL, licence, modifications) before committing it. Candidate sources: Poly Haven (CC0), ambientCG (CC0), Sketchfab (per-model licence; check each one), Fab (per-pack licence).

## Software dependencies

Open-source npm and PyPI packages are used under their own licences (MIT, BSD, Apache-2.0, ISC). See `frontend/package.json` and `backend/requirements.txt`.
