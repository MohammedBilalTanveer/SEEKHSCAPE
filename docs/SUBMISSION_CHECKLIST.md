# Final submission checklist

Deadline: **30 November 2026, 11:59 PM IST**. Submit once only, after every box below is checked.

Legend: ✅ verified by the build agent · ⬜ needs the developer (account access or manual action)

## Code

- ✅ Public GitHub repository pushed: https://github.com/MohammedBilalTanveer/SEEKHSCAPE
- ✅ `docker-compose.yml` at repository root
- ✅ Main app served on port 3000 (`${WEB_PORT:-3000}:80`)
- ✅ Clean Docker start without `.env` (see BUILD_PROGRESS, Stages 10 and 20; latest run on port 3100 because 3000 was busy locally)
- ✅ `.env.example` exists and contains placeholders only
- ✅ No secrets committed; `/api/config/public` leaks none (tested); no `VITE_*` secrets
- ✅ At least 300 lines of original application code (about 3,270 non-blank, non-comment lines)
- ✅ Core journey works: enter lab → wire circuit → toggle switch → bulb glows → typed explanation → tutor feedback → mission complete
- ✅ Asset licences recorded (`ASSET_CREDITS.md`: original Blender GLBs, CC0 Poly Haven textures and HDRI, public-domain Natural Earth, Terrain Tiles with attribution)
- ✅ README has exact startup instructions
- ✅ Clean local clone without `.env`: healthy, 39 browser tests passed (port 3200, 30 November 2026)
- ⬜ **Organiser's exact problem statement** pasted into `docs/evaluation/PROBLEM_ALIGNMENT_EVIDENCE.md`
- ⬜ API keys that were pasted into chats replaced, and spending limits set
- ⬜ Clean-clone test from the **GitHub URL** after pushing (`git clone … && docker compose up --build`)

## Wispr desktop manual test (developer laptop)

- ⬜ Wispr Flow signed in, plan active, microphone permitted
- ⬜ Push-to-talk shortcut confirmed as Caps Lock (tray → Shortcuts)
- ⬜ Focus the explanation box, hold Caps Lock, speak, release; text appears in the box
- ⬜ Edit the text, submit; the tutor uses the edited text
- ⬜ Record the result in `docs/BUILD_PROGRESS.md` (Stage 5 manual test table)

## Demo video

- ⬜ Recorded from the running app (`docs/DEMO_SCRIPT.md`)
- ⬜ 3 minutes or less
- ⬜ Uploaded to YouTube as public or unlisted
- ⬜ No secrets or private info visible
- ⬜ URL added to README and here: `________________________`

## Pitch deck

- ✅ PDF exported: `docs/pitch/SEEKHSCAPE_Pitch_Deck.pdf` (text is selectable, not images)
- ✅ Problem and solution
- ✅ Target users and potential reach (UDISE+ 2025-26 figures, cited)
- ✅ Dependencies, cost controls and fallbacks
- ✅ Launch plan
- ✅ Current features separated from roadmap
- ⬜ Final read-through of every page by the developer

## Submission

- ⬜ GitHub URL verified (opens while signed out)
- ⬜ YouTube URL verified (opens while signed out)
- ⬜ PDF verified
- ⬜ Submitted before the deadline
