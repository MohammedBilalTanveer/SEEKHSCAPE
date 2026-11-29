/**
 * Guided tours: data only. Every stop points at a real waypoint of its world (or a field-trip stop) and explains
 * it with reviewed lesson facts (`facts`, by ID). `say` lines describe the app itself (controls, what is
 * reconstructed) and never state new historical or geographical facts. Tests check every ID.
 */
export interface GuidedTourStop {
  id: string;
  waypointId: string;
  title: string;
  /** Lesson fact IDs spoken at this stop (from the tour's lesson). */
  facts: string[];
  /** App-level narration (no new facts), spoken before the facts. */
  say?: string;
  question?: string;
  optional?: boolean;
}

export interface GuidedTour {
  id: string;
  topicId: string;
  /** WorldDef id, or "field-<trip>" for geography field trips. */
  worldId: string;
  lessonId: string | null;
  title: string;
  intro: string;
  stops: GuidedTourStop[];
  completion: string;
  supportedLanguages: string[];
  estimatedMinutes: number;
}

const WALK = "Walk with W A S D or the arrow keys, drag to look, and say \"continue\" when you are ready for the next place.";

export const TOURS: GuidedTour[] = [
  {
    id: "mohenjo_daro_intro",
    topicId: "history.india.mohenjo_daro",
    worldId: "mohenjo-daro",
    lessonId: "history-india-indus",
    title: "A walk through Mohenjo-daro",
    intro: `Welcome to Mohenjo-daro. This is a reconstruction: the foundations follow excavation plans, but wall heights and roofs are inferred. ${WALK} Follow me.`,
    stops: [
      { id: "street", waypointId: "street", title: "Main street", facts: ["grid"], question: "Look along the street. How do the main street and the lanes meet?" },
      { id: "drain", waypointId: "drain", title: "Covered drain", facts: ["drains"], say: "Press E to lift the drain covers and look inside.", question: "Why might the people of Mohenjo-daro have covered their drains?" },
      { id: "well", waypointId: "well", title: "Street well", facts: ["wells"], question: "Why would a city need so many wells?" },
      { id: "house", waypointId: "house", title: "Courtyard house", facts: ["bricks"], say: "The plan of this house is inferred from excavated walls.", optional: true },
      { id: "citadel", waypointId: "citadel", title: "Western mound", facts: ["citadel"], say: "Climb the stairs onto the mound." },
      { id: "bath", waypointId: "bath", title: "Great Bath", facts: ["bath", "bath_use"], question: "What do you think the Great Bath was used for, and how sure can we be?" },
    ],
    completion: "That's the end of the walk. Keep exploring, inspect things with E, and tell me what the city's plan says about the people who built it.",
    supportedLanguages: ["en"],
    estimatedMinutes: 8,
  },
  {
    id: "great_pyramid_interior",
    topicId: "history.egypt.great_pyramid",
    worldId: "pyramid-interior",
    lessonId: "history-ancient-egypt",
    title: "Inside the Great Pyramid",
    intro: `This is a learning reconstruction of the Great Pyramid's mapped passages, built from published measurements. Only known, accessible spaces can be walked; voids found by scans are not. ${WALK}`,
    stops: [
      { id: "entrance", waypointId: "entrance", title: "Original entrance", facts: ["entrance"], question: "Which face of the pyramid is the entrance on?" },
      { id: "descending", waypointId: "descending", title: "Descending Passage", facts: ["descending"], question: "Why do you think a passage would slope this steeply?" },
      { id: "ascending", waypointId: "ascending", title: "Ascending Passage", facts: ["ascending"] },
      { id: "gallery", waypointId: "gallery", title: "Grand Gallery", facts: ["gallery", "bigvoid"], question: "How is this roof different from the passages you walked through?" },
      { id: "queens", waypointId: "queens", title: "'Queen's Chamber'", facts: ["queens_room", "queens_name"], optional: true },
      { id: "kings", waypointId: "kings", title: "King's Chamber", facts: ["kings", "relieving"], question: "What is the King's Chamber made of, and why might that matter?" },
    ],
    completion: "You have reached the King's Chamber, the end of the mapped route. Ask me anything about what you saw, or walk back down.",
    supportedLanguages: ["en"],
    estimatedMinutes: 10,
  },
  {
    id: "giza_intro",
    topicId: "history.egypt.giza",
    worldId: "giza",
    lessonId: "history-ancient-egypt",
    title: "The Giza Plateau",
    intro: `This is the Giza Plateau on real elevation data, with the monuments placed from published positions. ${WALK} Follow me.`,
    stops: [
      { id: "start", waypointId: "start", title: "The Great Pyramid", facts: ["khufu"], question: "Who was the Great Pyramid built for?" },
      { id: "sphinx", waypointId: "sphinx", title: "The Great Sphinx", facts: ["sphinx"], question: "Which part of the Sphinx story is evidence, and which is interpretation?" },
      { id: "khafre", waypointId: "khafre", title: "Pyramid of Khafre", facts: ["khafre_casing"] },
      { id: "workers", waypointId: "workers", title: "Workers' town", facts: ["workers"], question: "What does the workers' town tell us about who built the pyramids?" },
    ],
    completion: "That's the plateau. Say \"take me inside the Great Pyramid\" to walk its passages.",
    supportedLanguages: ["en"],
    estimatedMinutes: 8,
  },
  {
    id: "dholavira_intro",
    topicId: "history.india.dholavira",
    worldId: "dholavira",
    lessonId: "history-india-dholavira",
    title: "Dholavira's water city",
    intro: `Welcome to Dholavira, in Kachchh. This is a reconstruction: walls, buildings and water levels are illustrative. ${WALK}`,
    stops: [
      { id: "ground", waypointId: "ground", title: "Open ground", facts: ["ground"] },
      { id: "castle", waypointId: "castle", title: "Castle", facts: ["layout"] },
      { id: "reservoir", waypointId: "reservoir", title: "Eastern reservoir", facts: ["reservoirs"], say: "Try the monsoon and dry-season buttons to see the water change.", question: "Why would a city in a dry region build reservoirs this big?" },
      { id: "dam", waypointId: "dam", title: "Check dam", facts: ["dams"], optional: true },
    ],
    completion: "That's Dholavira's water system. Explain to me how the city collected and stored water.",
    supportedLanguages: ["en"],
    estimatedMinutes: 8,
  },
  {
    id: "sanchi_intro",
    topicId: "history.india.sanchi",
    worldId: "sanchi",
    lessonId: "history-india-sanchi",
    title: "The Great Stupa at Sanchi",
    intro: `Welcome to Sanchi. This stupa is a simplified massing model: the gateway carvings are not reproduced. ${WALK}`,
    stops: [
      { id: "approach", waypointId: "approach", title: "Southern approach", facts: ["ashoka_phase"] },
      { id: "torana-south", waypointId: "torana-south", title: "South gateway", facts: ["toranas"], question: "Who added the gateways, and when?" },
      { id: "pillar", waypointId: "pillar", title: "Ashokan pillar", facts: ["pillar"] },
      { id: "terrace", waypointId: "terrace", title: "The terrace", facts: ["parts"], say: "Climb the stairs onto the terrace." },
    ],
    completion: "That's the stupa. Explain to me how it changed from Ashoka's time to the Satavahanas.",
    supportedLanguages: ["en"],
    estimatedMinutes: 7,
  },
  {
    id: "lab_intro",
    topicId: "science.electricity",
    worldId: "science-lab",
    lessonId: null,
    title: "The science lab",
    intro: `Welcome to the lab. ${WALK} I'll show you the stations.`,
    stops: [
      { id: "electricity", waypointId: "electricity", title: "Electricity bench", facts: [], say: "This is the electricity bench: a battery, a knife switch and a bulb. Pick up the parts from the shelf and wire a closed circuit. Say \"close the switch\" when your circuit is ready." },
      { id: "physics", waypointId: "physics", title: "Physics station", facts: [], say: "At the physics station you can time a pendulum.", optional: true },
      { id: "chemistry", waypointId: "chemistry", title: "Chemistry station", facts: [], say: "At the chemistry station you can heat a particle chamber. Try saying \"set the particles to gas\".", optional: true },
      { id: "biology", waypointId: "biology", title: "Biology station", facts: [], say: "At the biology station you can take apart a plant cell.", optional: true },
    ],
    completion: "Those are the stations. Start with the electricity bench, and talk to me while you work.",
    supportedLanguages: ["en"],
    estimatedMinutes: 4,
  },
  {
    id: "ganga_journey",
    topicId: "geography.ganga",
    worldId: "field-ganga",
    lessonId: "geography-explorer",
    title: "The Ganga, from glacier to delta",
    intro: "This field trip uses real elevation data, stretched upwards so the slopes are easy to see. River lines are approximate. Say \"continue\" to travel to the next place.",
    stops: [
      { id: "gaumukh", waypointId: "field:gaumukh", title: "Gaumukh", facts: ["ganga"], question: "What does the river start as, up here?" },
      { id: "devprayag", waypointId: "field:devprayag", title: "Devprayag", facts: [] },
      { id: "haridwar", waypointId: "field:haridwar", title: "Haridwar", facts: ["plains"] },
      { id: "varanasi", waypointId: "field:varanasi", title: "Varanasi", facts: [] },
      { id: "sundarbans", waypointId: "field:sundarbans", title: "Sundarbans", facts: ["ganga_mouth"], question: "How has the river and the land changed since Gaumukh?" },
    ],
    completion: "From glacier to delta. Tell me how the river and the land changed along the way.",
    supportedLanguages: ["en"],
    estimatedMinutes: 10,
  },
  {
    id: "monsoon_ghats",
    topicId: "geography.monsoon",
    worldId: "field-monsoon",
    lessonId: "geography-explorer",
    title: "Monsoon on the Western Ghats",
    intro: "This field trip uses real elevation data near Agumbe. Say \"start the monsoon\", then read the three rain gauges.",
    stops: [{ id: "ghats", waypointId: "field:ghats", title: "Western Ghats", facts: ["orographic"], question: "Which gauge collects the most rain, and why?" }],
    completion: "Explain to me what a rain shadow is, using the gauges.",
    supportedLanguages: ["en"],
    estimatedMinutes: 5,
  },
  {
    id: "landforms",
    topicId: "geography.landforms",
    worldId: "field-landforms",
    lessonId: "geography-explorer",
    title: "Desert, plateau, mountain",
    intro: "Three landscapes from real elevation data, stretched upwards so the shapes are easy to see. Say \"continue\" to travel on.",
    stops: [
      { id: "thar", waypointId: "field:thar", title: "Thar Desert", facts: ["thar"] },
      { id: "deccan", waypointId: "field:deccan", title: "Deccan Plateau", facts: ["deccan"] },
      { id: "himalaya", waypointId: "field:gaumukh", title: "The Himalaya", facts: ["himalayas"] },
    ],
    completion: "Compare the three landscapes: what shaped each one?",
    supportedLanguages: ["en"],
    estimatedMinutes: 8,
  },
];

export const tourById = (id: string | null | undefined) => TOURS.find((t) => t.id === id);
export const isFieldTour = (t: GuidedTour) => t.worldId.startsWith("field-");
