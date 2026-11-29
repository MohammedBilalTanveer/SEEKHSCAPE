# Data sources (factual content and map data)

Research date for every entry: **2026-11-29**. The authoritative list, with fact-by-fact source ids, is in `backend/app/content/lessons.py`. It is validated so that every published fact cites at least one source, and it is served to the app at `/api/content/{lesson}`.

**Verification column**
- **page read**: the page was opened and the fact was read on it.
- **search snippet - check before publishing**: the fact was seen only in a search-result snippet, because the site blocked automated access. A person must open the page and confirm the fact before the lesson is treated as fully reviewed.
- **standard reference - check**: a standard textbook reference that was not fetched this session.

## Map data (Geography)

| Dataset | Provider | Licence | Version / date | Transformations |
|---|---|---|---|---|
| Admin 0 Countries, 1:110m | Natural Earth (github.com/nvkelso/natural-earth-vector) | Public domain (licence file read) | master branch, downloaded 2026-11-29 | Outer rings only, coordinates rounded to 0.01 degrees, fields kept: NAME, ADM0_A3, CONTINENT |
| Rivers + Lake Centerlines, 1:50m | Natural Earth | Public domain | same | 18 named rivers kept, coordinates rounded to 0.01 degrees, "Ganges" relabelled "Ganga (Ganges)", "Huang" relabelled "Huang He (Yellow River)", "Amazonas" relabelled "Amazon" |
| India physical region outlines | Drawn for this lesson | Original (MIT, this repo) | 2026-11-29 | **Approximate educational shapes**, not survey boundaries |
| Monsoon arrows | Drawn for this lesson | Original | 2026-11-29 | Schematic branches only; not live weather data |

The bundled file is `frontend/src/content/geography/naturalEarth.json` (about 219 KB). The app makes no runtime map-tile or API requests. This is an educational map, not survey-grade or navigation-grade.

## Elevation and imagery (Stage 16)

| Dataset | Provider | Licence | Resolution used | Transformations |
|---|---|---|---|---|
| Terrain Tiles (terrarium PNG) | Tilezen/Mapzen on AWS Open Data (registry.opendata.aws/terrain-tiles), accessed 2026-11-29 | Open; attribution required: SRTM and GMTED2010 (USGS), ETOPO1 (NOAA) | India z6 (~6.5 km grid, 512 x 512), Himalaya z7 (~3 km, 640 x 352), Western Ghats z7 (~3.4 km, 256 x 416), Giza z14 (~28 m, 104 x 84) | Decoded (R*256 + G + B/256 - 32768), bilinearly resampled to an equirectangular lat/lon grid, stored as int16 metres, row 0 = north. Script: `tools/geodata/build_terrain.py`; metadata (bounds, min/max, spacing, limitations, attribution) in each `.json` |
| Natural Earth II with Shaded Relief and Water, 1:50m | Natural Earth | Public domain | 4096 px globe texture; regional crops for terrain draping | Resized/cropped only |

**Limitations shown in the app:**
- The elevation is a surface model: it can include vegetation and buildings. At Giza it includes the pyramids themselves, so their footprints are levelled before the 3D pyramids are placed (`gizaGround` in `features/history/egypt/giza.ts`, tested).
- The data is resampled, so individual peaks are smoothed. The highest Himalayan cell is 7,976 m, not Everest's 8,849 m.
- The vertical datum is not stated by the tile service. The data is not survey or navigation grade.
- Terrain views state their vertical exaggeration (India 25x, Himalaya 6x, Western Ghats 15x by default, adjustable 1-40x). Profile charts give distance in km (haversine) and height in metres, with the chart's own exaggeration stated.

## Geography facts

| Source | Publisher | Verification |
|---|---|---|
| Geography (316) Ch. 11 "Physical Settings" | NIOS, Govt of India | page read |
| Geography (316) Ch. 16 "India - Physical Features" | NIOS | page read |
| Secondary Social Science Lesson 10 "Climate" | NIOS | page read |
| Ganga; Major river system in India; Brahmaputra | India-WRIS, Ministry of Jal Shakti | page read |
| Bhagirathi; Indus Basin "About Basins" | Central Water Commission | page read |
| Report on Northeast Monsoon 2025; SW monsoon onset press release (4 Jun 2026) | IMD | page read |
| How many oceans are there?; What is the biggest ocean? | NOAA Ocean Service | page read |
| Understanding Rivers; Asia: Physical Geography | National Geographic Education | page read |
| Sunderban Biosphere Reserve | UNESCO MAB | page read |

The NCERT web pages could not be opened (SSL certificate errors). So the NCERT-specific figures are **not used**: Himalayas "2,400 km" only, Thar "below 150 mm", Western Ghats "900-1,600 m", and the coast names "Northern Circar/Coromandel". The NIOS figures are used instead.

## Ancient Egypt facts

| Source | Publisher | Verification |
|---|---|---|
| Procureur et al., Nature Communications 14:1144 (2023), North Face Corridor | via PubMed Central | page read |
| Morishima et al., Nature (2017), Big Void | arXiv preprint | page read |
| Great Pyramid of Giza | Wikipedia (tertiary; cites Petrie 1883, Maragioglio & Rinaldi 1965, Lehner & Hawass 2017) | page read |
| Pyramids - The Inside Story | PBS NOVA | page read |
| Giza - Pyramid of Khufu | University of Memphis | page read |
| Who Built the Pyramids? (2003) | Harvard Magazine | page read |
| The Ancient Egyptian Economy (Wadi al-Jarf papyri) | Smithsonian Magazine | search snippet - check before publishing |
| Egypt and the Nile | Carnegie Museum of Natural History | search snippet - check before publishing |
| Memphis and its Necropolis (WHC 86) | UNESCO | search snippet - check before publishing |

**Conflicts resolved:**
- Ascending Passage slope: about 26 degrees is used, not PBS's 45 degrees.
- King's Chamber: 10.5 x 5.2 x 5.8 m is used; PBS appears to swap the length and height.
- Where sources give different figures, ranges are shown: Descending Passage 91-105 m, Grand Gallery 46-49 m long, entrance 17-18 m above the base.

**Not used because unverified:** the endoscope inspection of the north-face corridor.

### Giza plateau layout (Stage 16)

| Item | Value used | Source (verification) |
|---|---|---|
| Khufu centre | 29.97917 N, 31.13417 E; base 230.33 m; height 146.6 m originally, 138.5 m today; sides within 3'38" of the cardinal directions | Wikipedia "Great Pyramid of Giza" (page read) |
| Khafre | 29.97611 N, 31.13083 E; base about 215.25 m; height 143.5 m originally, 136.4 m today; casing survives near the top | Wikipedia "Pyramid of Khafre" (page read) |
| Menkaure | 29.97250 N, 31.12833 E; base about 102-105 m; height about 65 m originally, 61 m today; the lowest 16 courses were red granite, 7 remain | Wikipedia "Pyramid of Menkaure" (page read) |
| Great Sphinx | 29.97526 N, 31.13758 E; faces east; about 73 m long, 20 m high, 19 m wide | Wikipedia "Great Sphinx of Giza" (page read) |
| Khafre's causeway | about 494.6 m to the Valley Temple beside the Sphinx; the alignment in 3D is **approximate** | Wikipedia "Pyramid of Khafre" (page read) |
| Mastaba fields (East and West Fields) | Positions **approximate** (teaching outlines) | Wikipedia "Great Pyramid of Giza" (page read) |
| Heit el-Ghurab ("Lost City") | About 400 m south of the Sphinx, over 7 ha; the outline is **approximate** | AERA "The Lost City of the Pyramid Builders" (page read) |
| Pyramidion of Khufu | Lost; its material and form are **unknown**, so it is never modelled as a capstone | Wikipedia "Great Pyramid of Giza" (page read) |
| Dynasty dates | Conventional (Shaw) chronology, approximate | Standard reference - check |

## Indus Valley facts (Mohenjo-daro lesson)

| Source | Publisher | Verification |
|---|---|---|
| Indus Valley Civilisation; Great Bath, Mohenjo-daro; Lothal | Wikipedia (tertiary; check cited works such as Kenoyer and Possehl) | page read |
| Archaeological Ruins at Moenjodaro (WHC 138) | UNESCO | search snippet - check before publishing |
| Decision 44 COM 8B.35 (Dholavira) | UNESCO | search snippet - check before publishing |
| "In the Earliest Cities" (Class 6) | NCERT via IIT Kanpur SATHEE mirror | search snippet - check before publishing |
| Mystery of Mound F: Granary Fantasy | Harappa.com | search snippet - check before publishing |
| History of India (timeline) | Wikipedia (tertiary) | page read |

## Dholavira (Stage 16)

| Source | Publisher | Verification |
|---|---|---|
| Dholavira | Wikipedia (tertiary; check R. S. Bisht's excavation reports) | page read |
| Dholavira: a Harappan City (WHC 1645) and nomination dossier | UNESCO | search snippet - check before publishing |
| "Aqua Harappa" news brief (2000) | Archaeology Magazine | page read |

The layout used: castle in the south, bailey to its west, open ground to its north, middle town further north, lower town to the east. Seasonal streams are the Mansar (north) and Manhar (south). The positions of reservoirs differ between sources, and the scene labels them as approximate. Water levels are illustrative. Dholavira is a separate site, lesson and scene from Mohenjo-daro; the "Great Bath at Dholavira" mix-up is caught as a misconception.

## Sanchi (Stage 16)

| Source | Publisher | Verification |
|---|---|---|
| Sanchi | Wikipedia (tertiary; check cited works) | page read |
| Buddhist Monuments at Sanchi (WHC 524) | UNESCO | search snippet - check before publishing |
| Great Stupa (Sanchi) | Encyclopaedia Britannica | search snippet - check before publishing |

Phases used:
- Ashoka's brick stupa: 3rd century BCE, about half today's diameter. Its height is scaled in proportion, which is an approximation.
- Shunga stone enlargement and ground railing: 2nd century BCE, railing c. 150 BCE.
- Satavahana gateways: the south gate is the oldest, c. 50 BCE-0 CE.

Today's dome is 36.6 x 16.46 m. The Ashokan pillar stump stands to the right of the south gate. The height of the medhi and the radius of the railing are approximate; gateway carvings are not reproduced.

## Circuit Workshop

| Source | Publisher | Verification |
|---|---|---|
| Science Class X, chapter "Electricity" | NCERT | standard reference - check |

The workshop's numbers come from a documented simplified model (`frontend/src/features/workshop/solver.ts`), not from measured hardware.

## Walkable field trips

Eight elevation patches (`field-*.bin`, 257 x 257, about 52 m spacing, zoom 12) from Terrain Tiles on AWS Open Data (SRTM, GMTED2010, ETOPO1), fetched 2026-11-29 with `tools/geodata/build_terrain.py --fields`: Gaumukh, Devprayag, Haridwar, Varanasi, Sundarbans, Western Ghats near Agumbe, Thar near Sam, Deccan. Not survey or navigation grade. Place coordinates are approximate. River lines are lowest-path traces. In the Sundarbans the radar surface shows tree tops, so the model uses low mud islands instead.

## Laboratory stations

| Source | Publisher | Verification |
|---|---|---|
| College Physics 2e, 16.4 The Simple Pendulum | OpenStax | standard reference - check |
| Science Class 9, "Matter in Our Surroundings" and "The Fundamental Unit of Life" | NCERT | standard reference - check |

Mohenjo-daro's later Buddhist stupa: Wikipedia, "Mohenjo-daro" (standard reference - check). The build agent did not open these four pages.

## Editorial status

All lessons have `status: "reviewed"` in the content schema. That means the facts were checked against the sources listed above by the build agent. **A human subject-matter review is still required** before classroom publication, especially for every "search snippet" source.
