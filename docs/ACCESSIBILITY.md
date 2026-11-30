# Accessibility

Target: WCAG 2.2 AA. **No conformance is claimed.** Automated rules find only part of the problems, and no screen-reader user has tested the site. Results: [`evaluation/ACCESSIBILITY_EVIDENCE.md`](evaluation/ACCESSIBILITY_EVIDENCE.md).

| Need | What the site offers |
|---|---|
| Cannot or prefer not to speak | Typing does everything speech does |
| Cannot hear | Everything Chirag says is written; conversation history |
| Cannot use a mouse | Every object and place in a list in the pause menu; circuits from drop-down lists; visible focus; focus moves into an opened panel and returns when it closes |
| Cannot see the 3D scene | Object lists, text descriptions, fact cards, 2D circuit diagram, flat map, section map; status and replies announced politely |
| Limited reach or precision | Guided stops instead of walking, 24 px minimum targets, adjustable speed and sensitivity, no timing, no jumping, dragging never required, no key combinations |
| Motion sensitivity | Reduced motion calms scenes and replaces the video; the video can be paused |
| Low vision | 4.5:1 text contrast, solid panels behind text, reflow at 320 px |
| Reading difficulty | One question at a time, replay, slower speech, spelling not marked |
| No WebGL, microphone, speech output or server | Diagram or lists; typing; captions; bundled lessons |

Status is always text plus a dot, never colour alone. Keys typed into a text box never move the player. The entry card and pause menu are non-modal on purpose: Chirag's dock stays usable while they are open.

## Known gaps

- No screen-reader session and no test with disabled users.
- The canvas itself is not perceivable; the lists replace it.
- Text size follows browser zoom. There is no separate control.
- Very small labels (10 to 11 px) remain in places.
- Mouse capture can surprise keyboard users; "Explore without capturing the mouse" avoids it.
- Hindi captions are not marked with `lang="hi"`.
- Two advisory texts (`aria-live` status and caption) can both be read when Chirag answers.
