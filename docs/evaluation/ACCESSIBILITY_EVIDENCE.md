# Accessibility evidence

`frontend/e2e/accessibility.spec.ts`, axe with the WCAG 2.0, 2.1 and 2.2 A and AA rules, 30 November 2026.

## Found by the first scan, and fixed

| Problem | Where | Fix |
|---|---|---|
| White on brand blue 3.95:1 | main buttons, Talk to Chirag | Brand blue darkened to `#2563EB` |
| Grey on paper cards 4.22:1 | checklists, cards, tables | Darker grey |
| Faint white text 4.4:1 | home page notes | Raised opacity |
| Checkboxes 13 px | globe layers, settings | 24 px |
| Visible "Voice on" missing from the accessible name | header | Name comes from the text |
| Label on an element that cannot have one | workshop bench, progress, feedback | Roles added |
| Escape did not close a panel before the model loaded | object panel | Handled in the panel |
| Focus lost when a panel closed | object panel, pause menu | Returns to the pause button |

## Result

| ID | Check | Result |
|---|---|---|
| A11Y-001 | axe: home, three subject pages, workshop, globe | PASS, 0 violations |
| A11Y-002 | axe: Mohenjo-daro entry card, exploring, mission panel, pause menu, object panel, voice options | PASS, 0 violations |
| A11Y-003 | axe: laboratory with the mission panel | PASS, 0 violations |
| A11Y-004 | Keyboard: skip link, open the dock, ask, read the answer | PASS |
| A11Y-005 | Keyboard: enter a world, open an object from the list, close it; focus goes in and returns | PASS |
| A11Y-006 | Walking keys typed in the box do not move the player | PASS |
| A11Y-007 | Reduced motion: no video | PASS |
| A11Y-008 | 320 px wide (400% zoom): no sideways scrolling on home and subject pages | PASS |
| A11Y-009 | Targets at least 24 x 24 px in a world | PASS |
| A11Y-010 | Microphone starts on click, stops on Stop and on a hidden page; text is reviewed first | PASS with a fake recogniser |
| A11Y-011 | No WebGL, no speech, no server | PASS (journeys 7, 8, 12) |
| A11Y-012 | Phone layout and touch pad | PASS, emulated |
| A11Y-013 | Screen reader | **NOT VERIFIED** |
| A11Y-014 | Real phone or tablet | **NOT VERIFIED** |
| A11Y-015 | Other worlds' panels with axe (Dholavira, Giza, pyramid, field trips) | **NOT VERIFIED** (they use the same components) |
| A11Y-016 | Text over the 3D scene and video | axe cannot measure it. Solid panels are used in worlds |

Automated rules find only part of the problems. This is not a conformance claim.
