# BolKeSeekho: demo video script (target 2:45, hard limit 3:00)

Record the **actual running app** (Docker at http://localhost:3000, or the local dev build). Browser zoom 100%, window about 1440×900. Close DevTools. Never show `.env`, keys or terminal output that contains secrets.

| Time | Section | On screen | Voice-over (suggested) |
|---|---|---|---|
| 0:00–0:20 | Problem | Landing screen over the 3D lab | "Most students learn circuits from diagrams. They rarely get to wire something, see it fail and explain why. UDISE+ 2025-26 reports that only about 58% of schools with secondary classes have an integrated science lab." |
| 0:20–0:40 | Product intro | Click **Enter the Electricity Lab**, then the Mission 01 briefing; point at Chirag | "BolKeSeekho is a voice-first 3D science lab. You enter the lab and start experimenting. Chirag, our lab companion, guides you." |
| 0:40–1:25 | Experiment | Click battery **+**, then switch left (wire appears). Then switch right to bulb left. Pause on the status: "Open circuit". Then bulb right to battery **−**: "Path complete, switch open". Click the lever: the bulb glows and charges flow. Open the switch: the bulb goes off. Close it again. | "Click a terminal, then another, to lay a wire. The circuit engine is deterministic, not AI. It knows the path is open. Now the loop is complete but the switch is open... close it, and the bulb lights. See the charges flowing from plus to minus." |
| 1:25–1:35 | Fault (optional) | Remove a wire: bulb off. Undo by adding it back | "Break the loop and the light goes out." |
| 1:35–2:15 | Voice and understanding | Click **Explain your thinking**. Hold **Caps Lock** (Wispr Flow) and say: *"The bulb glows because the battery, wires and bulb form a complete closed path, and the switch closes the gap."* Release; the text appears. Make a small edit. Click **Submit explanation**. | "I explain my reasoning by voice. Wispr Flow on this laptop types what I say into the box, so I can review it before I submit." |
| | Fallback note | If dictation fails: type the same sentence | "No Wispr app? Typing always works." |
| 2:15–2:35 | Learning result | Mission complete card: "Understood", Chirag's message, next challenge. Optionally show Mission 02 and a misconception reply ("the bulb uses up the current") | "Chirag checks the explanation, catches misconceptions like 'current gets used up', and asks a guiding question." |
| 2:35–2:55 | Impact and close | Back to the lab view | "We start with Classes 8 to 10: one or two pilot schools and a teacher champion each. Next come more experiments and Indian-language feedback. BolKeSeekho: Speak. Experiment. Discover." |

## Recording checklist

- [ ] Confirm in the Wispr Flow tray menu that the Push-to-talk shortcut is **Caps Lock** (or say the real shortcut).
- [ ] Hold Caps Lock long enough to start dictation; a short tap may be treated as a cancelled start.
- [ ] Record a backup take that uses typed input.
- [ ] Do not demonstrate direct Wispr API mode unless it has been approved, configured and tested.
- [ ] Keep it to 3:00 or less; upload as **public or unlisted**; add the URL to README and SUBMISSION_CHECKLIST.
