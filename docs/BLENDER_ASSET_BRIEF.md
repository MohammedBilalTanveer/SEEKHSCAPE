# Blender asset brief (GLB models still needed)

**Status: none of these models exist yet.** Blender was not installed in the build environment, so the repository contains no `.blend` or `.glb` files. Every 3D object in the app is procedural Three.js geometry, textured with CC0 Poly Haven materials (see `ASSET_CREDITS.md`).

This brief describes what a 3D artist should make so the procedural stand-ins can be swapped out without code changes to the missions.

## Rules for every asset

- **Format.** glTF 2.0 binary (`.glb`), metres, +Y up, facing -Z (three.js forward). Apply transforms before export.
- **Budget.** Under 30k triangles for a hero model, under 5k for props. Textures at 1k (2k only for hero surfaces), packed as base colour, ORM and normal. Draco or Meshopt compression is fine (the loader can be enabled).
- **Anchors.** Use named empties for anything the code attaches to (terminals, camera stations, hotspots). Names are listed per asset below and in `frontend/src/features/assets/assetManifest.ts`.
- **Honesty.**
  - Do not add carvings, inscriptions, paint or details that are not documented.
  - Where something is unknown (for example Khufu's pyramidion), leave it out and keep the "unknown" marker in code.
  - Carvings on the Sanchi gateways must either follow published photographs, with the source recorded, or be left as plain massing.
- **Credits.** Record the creator, the licence and the source of any third-party texture in `ASSET_CREDITS.md` before committing.

## Priority list

| # | Asset | Replaces (code) | Scale / reference | Anchors |
|---|---|---|---|---|
| 1 | Great Pyramid interior kit: passage segment, Grand Gallery bay (corbels), King's Chamber with coffer, Queen's Chamber (gabled), antechamber with portcullis slots | `SolidPassage`, `SolidGallery`, `SolidRoom` in `EgyptScenes.tsx` | Dimensions in `features/history/egypt/pyramidData.ts` (passage 1.05 x 1.2 m; gallery 2.06 m wide, about 8.6 m high, seven corbel courses; King's Chamber 10.5 x 5.2 x 5.8 m) | `station_<id>` empties matching `STATIONS` |
| 2 | Great Sphinx | `SphinxModel` in `GizaWorld.tsx` | About 73 m long, 20 m high, 19 m wide; faces east. Weathered body; a missing nose is documented | `hotspot_sphinx` |
| 3 | Pyramid "today" surfaces: stepped core courses with the Khafre top casing remnant, and Menkaure's partial granite courses | `PyramidModel` bands | Heights and bases in `features/history/egypt/giza.ts` | none (placed by code at the published coordinates) |
| 4 | Valley Temple and mortuary temple (Khafre), massing only | Blocks in `Causeway` | Granite-faced Valley Temple beside the Sphinx | `hotspot_causeway` |
| 5 | Sanchi Great Stupa: anda, medhi with double stair, harmika and chhatra, vedika segments, one torana (instanced four times) | `SanchiContent` in `SiteScenes.tsx` | Dome 36.6 m across, about 16.5 m high; gateways roughly 10 m. The medhi height and railing radius are approximate, so check them against a site plan | `torana_south`, `pillar`, `harmika` |
| 6 | Dholavira kit: stone wall segment, gate, reservoir with steps, check dam | `Walls`, `Block` in `SiteScenes.tsx` | City about 771 x 617 m; largest reservoir about 80 x 12 x 7 m | `hotspot_<id>` |
| 7 | Mohenjo-daro kit: courtyard house, covered drain segment, well, Great Bath | `House`, `Drain` in `IndusScene.tsx` | Great Bath about 12 x 7 x 2.4 m | `hotspot_<id>` |
| 8 | Electricity lab hero props: battery, knife switch, bulb holder | Procedural parts in `components/lab/electricity/` | Terminal empties exactly as `features/circuit/layout.ts` | `battery.pos`, `battery.neg`, `bulb.a`, `bulb.b`, `switch.a`, `switch.b` |

## Hook-up checklist (for the developer)

1. Put files in `frontend/public/assets/models/` and register them in `assetManifest.ts` (`glb` field).
2. Load them with Drei's `useGLTF` inside the existing `Suspense` boundaries, and keep the procedural component as the fallback.
3. Re-run `npx vitest run` (the manifest test checks ids and anchors), then browser-check each world.
4. Update `ASSET_CREDITS.md` and `docs/BUILD_PROGRESS.md`. Only then may the README mention GLB models.
