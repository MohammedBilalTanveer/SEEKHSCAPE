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

**Not used because unverified:** the endoscope inspection of the north-face corridor, and the exact heights of Khafre's and Menkaure's pyramids. The 3D models use approximate sizes, labelled "schematic".

## Indus Valley facts

| Source | Publisher | Verification |
|---|---|---|
| Indus Valley Civilisation; Great Bath, Mohenjo-daro; Lothal | Wikipedia (tertiary; check cited works such as Kenoyer and Possehl) | page read |
| Archaeological Ruins at Moenjodaro (WHC 138) | UNESCO | search snippet - check before publishing |
| Decision 44 COM 8B.35 (Dholavira) | UNESCO | search snippet - check before publishing |
| "In the Earliest Cities" (Class 6) | NCERT via IIT Kanpur SATHEE mirror | search snippet - check before publishing |
| Mystery of Mound F: Granary Fantasy | Harappa.com | search snippet - check before publishing |
| History of India (timeline) | Wikipedia (tertiary) | page read |

## Circuit Workshop

| Source | Publisher | Verification |
|---|---|---|
| Science Class X, chapter "Electricity" | NCERT | standard reference - check |

The workshop's numbers come from a documented simplified model (`frontend/src/features/workshop/solver.ts`), not from measured hardware.

## Editorial status

All lessons have `status: "reviewed"` in the content schema. That means the facts were checked against the sources listed above by the build agent. **A human subject-matter review is still required** before classroom publication, especially for every "search snippet" source.
