/**
 * Subject / topic registry for the multi-subject platform.
 * A topic is only "available" when it has a working interaction, a testable learning objective,
 * tutor grounding and tests. Everything else is "coming_next" (no clickable screen).
 */
export type SubjectId = "science" | "history" | "geography";
export type ModuleStatus = "available" | "in_development" | "coming_next";
export type LanguageCode = "en" | "hi" | "kn";

export interface TopicDef {
  id: string;
  title: string;
  summary: string;
  status: ModuleStatus;
  /** Route for available topics only. */
  route?: string;
  grades: string;
  objectives: string[];
  /** Languages that are actually tested for this topic. */
  languages: LanguageCode[];
  /** Short note about the experience, e.g. "3D bench, 3 missions". */
  experience?: string;
}

export interface SubjectDef {
  id: SubjectId;
  title: string;
  pitch: string;
  route: string;
  accent: string;
  topics: TopicDef[];
}

export const LANGUAGE_LABELS: Record<LanguageCode, string> = { en: "English", hi: "Hindi", kn: "Kannada" };

export const SUBJECTS: SubjectDef[] = [
  {
    id: "science",
    title: "Science",
    pitch: "Build and test circuits in a 3D lab, then explain what you observe.",
    route: "/science",
    accent: "from-blue-600 to-cyan-500",
    topics: [
      {
        id: "electricity",
        title: "Electricity Lab",
        summary: "Wire a battery, knife switch and bulb. Light It Up, Find the Fault, Explain the Circuit.",
        status: "available",
        route: "/science/electricity",
        grades: "Classes 8-10",
        objectives: ["Explain why a closed circuit is needed", "Explain the role of a switch", "Diagnose an open circuit"],
        languages: ["en"],
        experience: "3D workbench · 3 missions",
      },
      {
        id: "circuit-workshop",
        title: "Circuit Workshop",
        summary: "LEDs and polarity, resistors, series vs parallel bulbs, Ohm's law with meters, a dimmer and a short-circuit hunt.",
        status: "available",
        route: "/science/circuit-workshop",
        grades: "Classes 8-10",
        objectives: ["Explain LED polarity", "Compare series and parallel circuits", "Relate V, I and R (Ohm's law)", "Diagnose a short circuit"],
        languages: ["en"],
        experience: "3D bench · 5 missions · live meters",
      },
      {
        id: "breadboard",
        title: "Breadboard Builder",
        summary: "Place components on a breadboard instead of loose wires.",
        status: "coming_next",
        grades: "Classes 9-10",
        objectives: ["Use breadboard rails and rows"],
        languages: [],
      },
      {
        id: "physics",
        title: "Physics Stations",
        summary: "Magnetism, forces and motion, pendulum, optics and simple machines.",
        status: "coming_next",
        grades: "Classes 6-10",
        objectives: [],
        languages: [],
      },
      {
        id: "chemistry",
        title: "Chemistry Models",
        summary: "Atoms, molecules, the periodic table and states of matter (conceptual, no hazardous procedures).",
        status: "coming_next",
        grades: "Classes 8-10",
        objectives: [],
        languages: [],
      },
      {
        id: "biology",
        title: "Biology Models",
        summary: "Plant and animal cells, DNA, the heart, the respiratory system and neurons.",
        status: "coming_next",
        grades: "Classes 8-10",
        objectives: [],
        languages: [],
      },
    ],
  },
  {
    id: "history",
    title: "History",
    pitch: "Explore places, artefacts and timelines, and learn how we know what we know.",
    route: "/history",
    accent: "from-amber-600 to-orange-500",
    topics: [
      {
        id: "india",
        title: "Indian History: Three Sites",
        summary: "Three separate places: Mohenjo-daro's brick grid and drains, Dholavira's stone city and water system, and Sanchi's stupa built in phases. Multi-site timeline.",
        status: "available",
        route: "/history/india",
        grades: "Classes 6-8",
        objectives: ["Describe Harappan town planning", "Explain Dholavira's water management", "Read the building phases of the Sanchi stupa", "Separate evidence from interpretation"],
        languages: ["en"],
        experience: "3 sites in 3D · 4 missions",
      },
      {
        id: "ancient-egypt",
        title: "Ancient Egypt",
        summary: "The Giza Plateau on real terrain (today and an Old Kingdom reconstruction), a textured walk inside the Great Pyramid, materials, and the Nile's seasons.",
        status: "available",
        route: "/history/ancient-egypt",
        grades: "Classes 6-9",
        objectives: ["Locate the Giza pyramids", "Navigate the Great Pyramid's mapped passages", "Compare limestone, granite and bedrock spaces", "Explain the Nile's role in Egyptian life", "Separate evidence from hypothesis"],
        languages: ["en"],
        experience: "3D plateau · pyramid interior · Nile · 5 missions",
      },
    ],
  },
  {
    id: "geography",
    title: "Geography",
    pitch: "Spin the Earth, trace rivers, explore India's landforms and the monsoon.",
    route: "/geography",
    accent: "from-emerald-600 to-teal-500",
    topics: [
      {
        id: "globe",
        title: "Earth Explorer: India and the World",
        summary: "An interactive 3D globe built from Natural Earth data: countries, rivers, India's physical regions and the monsoon.",
        status: "available",
        route: "/geography/explorer",
        grades: "Classes 6-9",
        objectives: ["Trace a river from source to mouth", "Explain orographic rainfall", "Compare the Himalayas and the Deccan Plateau", "Name continents and oceans"],
        languages: ["en"],
        experience: "3D globe · terrain · 5 missions",
      },
      {
        id: "terrain",
        title: "Terrain and Elevation View",
        summary: "3D relief of India, the Himalaya and the Western Ghats from open elevation data (SRTM-derived Terrain Tiles), with elevation profiles in metres.",
        status: "available",
        route: "/geography/explorer?view=terrain",
        grades: "Classes 7-10",
        objectives: ["Read an elevation profile", "Describe how land rises from the Ganga plain to the Himalaya", "Explain vertical exaggeration"],
        languages: ["en"],
        experience: "3D terrain · profiles · inside Earth Explorer",
      },
    ],
  },
];

export const getSubject = (id: string) => SUBJECTS.find((s) => s.id === id);
export const availableTopics = () => SUBJECTS.flatMap((s) => s.topics.filter((t) => t.status === "available").map((t) => ({ subject: s, topic: t })));
