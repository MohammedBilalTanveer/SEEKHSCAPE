# Performance

Measured on 30 November 2026 with `npm run e2e -- e2e/performance.spec.ts` against the Docker site on the development laptop, in Chrome **with software rendering** (no graphics card). Times are therefore pessimistic, and no frame rate can be concluded from them.

## Transferred on a first visit (compressed, KB)

| Page | JavaScript | Models | Textures | Total | Requests | Ready |
|---|---|---|---|---|---|---|
| Home (reduced motion: no video) | **103** (was 432) | 0 | 0 | 327 (was 656) | 8 | |
| Laboratory | 538 | 675 | 1,558 | 2,863 | 28 | 4.1 s |
| Mohenjo-daro | 529 | 1,085 | 3,658 | 6,122 | 25 | 3.9 s |
| Sanchi | 529 | 984 | 4,711 | 7,072 | 26 | 3.2 s |
| Giza | 534 | 3,365 | 7,884 | 12,645 | 33 | 5.8 s |
| Great Pyramid interior | 534 | 1,545 | 0* | 2,180 | 19 | 1.8 s |
| Gaumukh | 620 | 53 | 2,091 | 3,712 | 24 | 3.6 s |

World rows were measured just before the chunk change, which does not affect what a world needs. "Ready" is the time until the pause button is usable and the network is idle. *Not yet requested when this was read. Readings of textures vary between runs for the same reason (Giza: 7,884 KB in one run, 0 in another).

**Fixed:** React was bundled inside the 3D chunk, so pages without 3D downloaded the whole engine. It now has its own chunk (`vite.config.ts`), and a test fails if the home page loads the 3D engine, a model or a texture.

**Memory:** JavaScript heap after each of six rounds of three worlds: 10, 11, 12, 12, 13, 14 MB, with one canvas throughout. That is slow growth, not a flat line. Graphics memory was not measured. Materials and tiled texture copies are now disposed when a world closes (`worldModel.tsx`).

## Models

Draco compressed, no embedded textures. "Parts" is the number of separately drawn pieces.

| Model | Size | Drawn triangles | Collision triangles | Parts |
|---|---|---|---|---|
| dholavira | 1,359 KB | 113,220 | 15,914 | 7 |
| giza | 3,445 KB | 229,006 | 2,304 | 31 |
| lab_props | 270 KB | 70,626 | 0 | 22 |
| mohenjo_daro | 1,111 KB | 110,424 | 5,062 | 16 |
| nature | 53 KB | 2,190 | 0 | 15 |
| pyramid_interior | 1,581 KB | 171,554 | 160,706 | 11 |
| sanchi | 1,007 KB | 68,386 | 13,204 | 11 |
| science_lab | 420 KB | 40,418 | 288 | 46 |

Textures: 15 sets, colour and normal map, all 1024 x 1024 JPEG, 19 MB on disk. A world loads only the sets it uses. Giza's two states and the interior's use of its own surface as collider are the largest costs.

## How it stays responsive

Worlds, pages and lessons load on demand. Rocks, plants, blocks and tombs are instanced. Player data never re-renders React. Movement uses fixed 1/120 s steps on a BVH, and the focus test runs ten times a second. Sun shadows follow the player, and the pyramid lights three lamps. Quality levels Low, Medium and High, with automatic step-down if the graphics driver resets. Elevation grids, the sky and the decoder are now gzipped by Nginx.

Requests have timeouts. A conversation request is aborted when the student cancels, sends something newer or leaves the world.

Home video (5.7 MB): muted, poster first, starts after the page, paused when hidden, not used with reduced motion or data saving, pausable. The page works without it.

## Not done

KTX2 textures and automatic level of detail; smaller textures for distant surfaces; a smaller mobile video; measurements on a low-end laptop or a real phone; frame rate with a graphics card (one earlier observation: about 50 to 60 fps at Medium in the Ghats, see BUILD_PROGRESS Stage 18).
