# Voice action catalogue

Generated from `CONTROLS` in `backend/app/content/catalog.py` (40 controls). A voice command can run nothing else.

**How a command runs:** words are matched by rules (a model is asked only when the rules find nothing, and its answer is checked the same way) → `validate_action` checks id, world, value, range and arguments → the browser checks that the open world registered the handler and that the request was made in this world → the handler changes the same store the mouse changes, reads the result back, and Chirag says that result. Chirag never announces success beforehand.

**Never guessed:** a missing or unclear terminal is asked for, source first, then destination. The unfinished request waits for the next sentence, can be cancelled, and ends after two minutes or when the world changes.

**Never run:** negated requests ("do not close the switch"), questions ("what happens if I close it?") and explanations that mention an action.

| Id | World | What it does | Values | Arguments | Asks first |
|---|---|---|---|---|---|
| `lab.switch` | science-lab | Knife switch | close, open |  |  |
| `lab.connect` | science-lab | Connect two terminals | none | from: battery.pos, battery.neg, bulb.a, bulb.b, switch.a, switch.b; to: battery.pos, battery.neg, bulb.a, bulb.b, switch.a, switch.b |  |
| `lab.disconnect` | science-lab | Remove a wire | last, between | from: battery.pos, battery.neg, bulb.a, bulb.b, switch.a, switch.b (optional); to: battery.pos, battery.neg, bulb.a, bulb.b, switch.a, switch.b (optional) |  |
| `lab.undo` | science-lab | Undo the last change | none |  |  |
| `lab.pick` | science-lab | Pick up a component | battery, switch, bulb |  |  |
| `lab.place` | science-lab | Place the component on the bench | none |  |  |
| `lab.status` | science-lab | Explain the circuit | none |  |  |
| `lab.demo` | science-lab | Show me how (demonstration) | none |  |  |
| `lab.reset` | science-lab | Reset the experiment | none |  | yes |
| `chemistry.state` | science-lab | Particle chamber state | solid, liquid, gas |  |  |
| `chemistry.temperature` | science-lab | Chamber temperature | -20 to 120 degrees Celsius |  |  |
| `physics.length` | science-lab | Pendulum length | 20 to 100 centimetres |  |  |
| `physics.mass` | science-lab | Pendulum mass | 100 to 500 grams |  |  |
| `physics.time` | science-lab | Time one swing | none |  |  |
| `biology.part` | science-lab | Plant cell part | wall, membrane, nucleus, vacuole, chloroplast, mitochondrion |  |  |
| `dholavira.season` | dholavira | Season | monsoon, dry |  |  |
| `sanchi.phase` | sanchi | Building phase | ashoka, shunga, satavahana |  |  |
| `mohenjo.drain_covers` | mohenjo-daro | Drain covers | lift, replace |  |  |
| `mohenjo.inspect` | mohenjo-daro | Inspect an object | street, drain, well, house, seal, weights, beads, pottery, citadel, bath, granary, stupa |  |  |
| `dholavira.inspect` | dholavira | Inspect an object | ground, castle, signboard, reservoir, bailey, middle-town, lower-town, stream, dam |  |  |
| `sanchi.inspect` | sanchi | Inspect an object | torana-south, pillar, vedika, anda, medhi, harmika, torana-north |  |  |
| `mohenjo.plan` | mohenjo-daro | City plan | show, hide |  |  |
| `dholavira.plan` | dholavira | Overview model | show, hide |  |  |
| `sanchi.plan` | sanchi | Overview model | show, hide |  |  |
| `giza.view` | giza | Time view | today, old-kingdom |  |  |
| `giza.inspect` | giza | Inspect a monument | great, khafre, menkaure, sphinx, causeway, cemeteries, workers |  |  |
| `giza.enter` | giza | Enter the Great Pyramid | none |  |  |
| `pyramid.inspect` | pyramid-interior | Inspect a place | entrance, descending, plugs, tunnel, subterranean, ascending, queens, gallery, ante, kings |  |  |
| `pyramid.section` | pyramid-interior | Section map | show, hide |  |  |
| `pyramid.voids` | pyramid-interior | Detected voids on the map | show, hide |  |  |
| `pyramid.exit` | pyramid-interior | Leave the pyramid | none |  |  |
| `nile.season` | egypt-nile | Nile season | akhet, peret, shemu |  |  |
| `geo.monsoon` | field-monsoon | Monsoon | start, stop |  |  |
| `geo.view` | geo-explorer | View | globe, map, terrain |  |  |
| `geo.layer` | geo-explorer | Map layer | on, off | layer: borders, continents, rivers, regions, monsoon, graticule |  |
| `geo.region` | geo-explorer | Region of India | himalayas, plains, thar, deccan, western-ghats, eastern-ghats |  |  |
| `geo.river` | geo-explorer | River | 18 registered places |  |  |
| `geo.ganga_point` | geo-explorer | End of the Ganga | source, mouth |  |  |
| `geo.terrain` | geo-explorer | Terrain region | india, himalaya, western-ghats |  |  |
| `geo.profile` | geo-explorer | Elevation profile | himalaya-ns, ghats-ew, india-ns |  |  |

Terminals: `battery.pos`, `battery.neg`, `bulb.a` (left), `bulb.b` (right), `switch.a` (left), `switch.b` (right).

Other actions: open a topic, guide or jump to a place, tour controls, speech controls, language, hint, explain, submit an answer, quiz (start, answer, control), close the topmost panel.

## Behaviour worth knowing

- Voice wiring needs both parts on the bench and empty hands, like the 3D scene. A refusal names the next step.
- Undo covers mouse, keyboard and voice. It does not cover reset or timing a swing.
- A demonstration (`lab.demo`) never completes a mission or records an attempt. Reset or undo restores counting.
- Reset removes wires and opens the switch. Parts stay on the bench.
- The walkable lab has no ammeter, so "read the ammeter" is not offered.
