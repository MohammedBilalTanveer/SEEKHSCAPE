# Privacy and data handling

There are no accounts. The site does not ask for a name, email, school, age or location.

| Data | Where | Kept for |
|---|---|---|
| Random browser id | Browser, and with each attempt on the server | Until the student clears browser data / the database is deleted |
| Mission, times, result, level | Server (SQLite) | Until the database is deleted. On Render's free plan that is every restart |
| **Text of mission explanations** (up to 2,000 characters) | Server, with the attempt | Same |
| Places visited in a mission | Server | Same |
| Conversation with Chirag (last 40 lines) | Browser memory only | Until the tab closes or **Clear conversation** is pressed |
| Language, controls, mute, electricity progress | Browser storage | Until cleared |
| Quiz answers and score | Server memory, under the random browser id | Up to one hour after the last use, or a restart |
| Audio | **Never stored by this site** | |

There is no automatic deletion period and no page for deleting one student's record. To delete everything: `docker compose down -v`. Both should be added before use with real classes.

## Who receives what

| Service | When | What |
|---|---|---|
| OpenAI | Only if configured, for general or unclear questions | The question, up to six recent lines, the current place, relevant lesson facts. Sent with `store: false` |
| OpenAI (speech) | Only if configured and Chirag is not muted | The words Chirag says. They can repeat part of what the student said. No identity; the audio is kept in memory for repeats and never written to disk |
| Google Gemini | Only if configured, electricity explanations | The explanation and the simulator state. On Google's free tier requests may be used to improve its products |
| Browser vendor | Only if the student presses Talk to Chirag | Audio, handled by the browser's own recogniser |
| Wispr | If the student uses their own Wispr app, or the optional API is configured | Audio and nearby text |

The voice dock tells the student that words go to the server, whether OpenAI or Gemini is in use, that audio is not stored, and not to share personal details.

## Controls for the student

Nothing records on page load. Talk, Stop, Cancel, Mute, Replay and Clear conversation. Clear speech is sent when the student stops talking; unclear speech is shown for review first. Hands-free is opt-in and always visible. Typing works for everything.

Use with schools needs its own privacy and legal review. No compliance claim is made.
