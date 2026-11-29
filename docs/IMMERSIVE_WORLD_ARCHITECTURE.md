# Immersive world architecture

## Layers

| Layer | Files (`frontend/src`) | Responsibility |
|---|---|---|
| Movement core | `features/exploration/collision.ts` | Kinematic capsule against a `three-mesh-bvh` triangle BVH. Fixed 1/120 s sub-steps, walls, steps, slopes, ducking, gravity, kill height. No React, unit-tested |
| Definitions | `features/exploration/types.ts` | `WorldDef`, `WorldInteractable`, `Waypoint`, `pickFocus` (which object gets the prompt) |
| Session | `features/exploration/explorationStore.ts` | Mode (intro, explore, pause), focus, inspection, teleport, close-up, quality and control preferences. Per-frame data stays outside React |
| Canvas | `components/exploration/ExplorationCanvas.tsx` | Canvas, quality profile, `PlayerController` (keyboard, mouse lock, drag look, touch, third person), focus ring, objective beacon, context-loss recovery, `FollowSun` |
| HUD | `components/exploration/ExplorationHUD.tsx` | Entry card, prompt, compass, pause menu, guided stops, keyboard object list, touch controls, inspection panel |
| Models | `components/exploration/worldModel.tsx` | Loads Draco GLBs with a local decoder, binds PBR materials by name, separates `Collision*` nodes |
| Missions | `features/exploration/useExplorerMission.ts` | Lesson, visits, object questions, tutor and the shared voice session |
| Shell | `components/world/WorldShell.tsx` | One layout for every subject |
| Worlds | `worlds/*` | Scene, lighting, spots and waypoints only. No world contains movement or voice code |

## Adding a world

1. Build a GLB with a script in `tools/blender` (metres, y up, named materials, `Collision*` proxies).
2. Export a `WorldDef` and a list of spots from `src/worlds`.
3. Render `ExplorationCanvas` and `ExplorationHUD` in the page and call `useExplorerMission`.
4. Add object questions and missions in `backend/app/content/worlds.py`, then run `tools/content/export_offline.py`.

## Blender pipeline

Blender 4.5 LTS runs headless through the official `bpy==4.5.17` wheel (Python 3.11) in a virtual environment outside the repository. Run a script from the repository root, for example `tools/blender/build_giza.py`. `preview.py` renders a quick check image.

| Script | GLB | Contents |
|---|---|---|
| `build_science_lab.py` | `science_lab` | Room, benches, cabinets, glassware, shelf, station furniture |
| `build_lab_props.py` | `lab_props` | Battery, knife switch, bulb, six plant-cell parts |
| `build_mohenjo_daro.py` | `mohenjo_daro` | Streets, houses, wells, drains with separate covers, mound, Great Bath |
| `build_india_sites.py` | `dholavira`, `sanchi` | Two separate sites |
| `build_giza.py` | `giza` | Coursed pyramids (two views), sculpted Sphinx, temples, mastabas, settlement, rocks |
| `build_pyramid_interior.py` | `pyramid_interior` | Passages and chambers as one boolean-united cavity; the same surface is the collider |
| `build_nature.py` | `nature` | Plants, boulder, measuring post, rain gauge, signpost |

Cycles ambient occlusion is baked to vertex colours. GLBs are Draco-compressed and carry no images: textures are the shared CC0 sets in `public/assets/textures`. KTX2 and automatic LOD meshes are not used yet.

## Performance

Worlds and models load lazily. Sun shadows follow the player. Pyramid lamps are pooled (three lights). Blocks, rocks and plants are instanced. Quality levels set resolution, antialiasing and shadows. If the graphics context is lost, the world restarts one level lower, then offers the list view with a retry button.

## Known limits

- Third person uses a simple procedural figure, not a rigged character.
- Mouse capture needs a browser that allows Pointer Lock; drag-to-look is the fallback.
- There is no ambient audio and there are no footsteps.
- The Nile scene, the globe and the Circuit Workshop bench are not walkable.
