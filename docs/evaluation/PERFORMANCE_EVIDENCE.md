# Performance evidence

Full tables and method: [`../PERFORMANCE.md`](../PERFORMANCE.md). Command: `npm run e2e -- e2e/performance.spec.ts`.

| ID | Requirement | Before | Now | Status |
|---|---|---|---|---|
| EFF-001 | Home page loads no 3D engine, model or texture | Loaded the 3D engine: 432 KB of JavaScript | 103 KB, none | PASS |
| EFF-002 | A world loads only its own models | not tested | Six worlds checked | PASS |
| EFF-003 | One canvas, no runaway memory over 18 world changes | not tested | One canvas; heap 10, 11, 12, 12, 13, 14 MB | PARTIAL: slow growth remains |
| EFF-004 | Materials and texture copies released | Not released | Disposed when the world closes | IMPLEMENTED; graphics memory not measured |
| EFF-005 | Elevation, sky and decoder compressed in transit | `.bin` not compressed | gzipped (largest grid 402 KB sent) | PASS |
| EFF-006 | Requests bounded and cancellable | No cancel; late replies could arrive | Cancel button, abort on newer message or leaving | AUTOMATED TESTED |
| EFF-007 | AI calls bounded | Bypassable limit | Session, address, total and concurrency limits; output caps | AUTOMATED TESTED |
| EFF-008 | Video does not block the page; poster; reduced motion and data saving | yes | unchanged | AUTOMATED TESTED (`heroVideo.test.tsx`) |
| EFF-009 | Assets inventoried | no | Models and textures listed | done |
| EFF-010 | Low quality profile works | | All browser tests run on Low with software rendering | PASS |
| EFF-011 | Frame rate on real graphics hardware, low-end laptop, phone | | | NOT VERIFIED |

First contentful paint of the home page was 916 ms in the final run and 2,844 ms in an earlier one. A single local reading varies too much to compare.
