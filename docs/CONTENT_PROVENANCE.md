# Content provenance

The list of sources, with publisher, address, access date and verification, is [`../DATA_SOURCES.md`](../DATA_SOURCES.md). Models, textures, imagery and video: [`../ASSET_CREDITS.md`](../ASSET_CREDITS.md). This page only explains how they reach the student.

1. A fact is written in `backend/app/content` with a label and one or more source ids. Tests fail if a source id does not exist.
2. The same file feeds the fact cards, Chirag's spoken facts, the tour narration (by fact id), the rubrics and the facts given to OpenAI. The offline copy is generated from it, and a test fails if it is out of date.
3. Cards show the label, the source, and for models a note on what is inferred.

| Label | Meaning |
|---|---|
| Evidence | Excavated, measured or recorded |
| Interpretation | What scholars infer |
| Debated | Scholars disagree, or it is not known |
| Reconstruction | Inferred for the model |
| Approximate | Simplified for learning |
| Unknown | Not established, so not shown |

Never added: secret rooms, treasure, invented signs, inscriptions or carvings. Conventional names carry a caveat. Labels were assigned by the developer and have not been reviewed by a historian or geographer.
