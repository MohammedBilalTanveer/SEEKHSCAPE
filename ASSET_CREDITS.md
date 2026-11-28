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
| Icons | [lucide-react](https://lucide.dev) | ISC | npm dependency |
| Favicon | Original SVG (`frontend/public/favicon.svg`) | MIT (this repo) | |

## Planned asset sources (not yet used)

If Blender GLB assets are added later, record each one here (creator, URL, licence, modifications) before committing it. Candidate sources: Poly Haven (CC0), ambientCG (CC0), Sketchfab (per-model licence; check each one), Fab (per-pack licence).

## Software dependencies

Open-source npm and PyPI packages are used under their own licences (MIT, BSD, Apache-2.0, ISC). See `frontend/package.json` and `backend/requirements.txt`.
