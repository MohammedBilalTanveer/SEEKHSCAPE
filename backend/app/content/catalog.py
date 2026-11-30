"""Learning catalogue: every topic Chirag can open, with aliases, routes, tours and world waypoints.

Only implemented experiences are `available`. Every ID here is checked against the frontend world registries by
tests (frontend `catalog.test.ts` reads `/content/catalog.json` exported from this module). Model output is never
trusted: any topic, route, tour, waypoint or control it proposes must exist here.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Topic:
    id: str
    title: str
    subject: str  # science | history | geography
    module: str
    route: str  # an application route (path + query); never a URL from user or model text
    summary: str  # short spoken-friendly description, written from the topic's lesson facts
    lesson_id: str | None = None
    world_id: str | None = None
    tour_id: str | None = None
    start_waypoint: str | None = None
    status: str = "available"  # available | coming_soon
    aliases: tuple[str, ...] = ()
    related: tuple[str, ...] = ()
    #: For coming-soon topics: the closest available topic to offer instead.
    closest: str | None = None
    #: How Chirag names it in a sentence ("Let's explore {spoken}"); defaults to the title.
    spoken: str | None = None

    @property
    def name(self) -> str:
        return self.spoken or self.title


TOPICS: tuple[Topic, ...] = (
    # ------------------------------------------------------------------ science
    Topic("science.electricity", "Electricity Lab", "science", "electricity", "/science/electricity",
          "In the Electricity Lab you wire a battery, a switch and a bulb into a closed circuit and test it.",
          lesson_id=None, world_id="science-lab", tour_id="lab_intro", start_waypoint="electricity",
          aliases=("electricity", "electricity lab", "electric circuit", "circuit", "circuits", "bulb", "battery", "how a circuit works",
                   "closed circuit", "bijli", "science lab", "lab", "the lab"),
          related=("science.circuit_workshop",), spoken="the Electricity Lab"),
    Topic("science.circuit_workshop", "Circuit Workshop", "science", "circuit-workshop", "/science/circuit-workshop",
          "The Circuit Workshop has LEDs, resistors, series and parallel bulbs, meters, a dimmer and a fuse.",
          lesson_id="science-circuit-workshop", world_id=None,
          aliases=("circuit workshop", "workshop", "ohm's law", "ohms law", "series and parallel", "series circuit", "parallel circuit", "led", "resistor", "resistors", "fuse", "dimmer"), spoken="the Circuit Workshop"),
    Topic("science.pendulum", "Physics station: the pendulum", "science", "physics", "/science/electricity?station=physics",
          "At the physics station you change a pendulum's length and mass and time its swing.",
          lesson_id="science-lab-stations", world_id="science-lab", start_waypoint="physics",
          aliases=("pendulum", "physics station", "simple pendulum", "time period", "swing"), spoken="the pendulum station"),
    Topic("science.particles", "Chemistry station: particles and heat", "science", "chemistry", "/science/electricity?station=chemistry",
          "At the chemistry station you heat a particle chamber and watch ice, water and steam.",
          lesson_id="science-lab-stations", world_id="science-lab", start_waypoint="chemistry",
          aliases=("particle chamber", "particles", "states of matter", "solid liquid gas", "chemistry station", "ice water steam", "melting", "boiling"), spoken="the particle chamber"),
    Topic("science.plant_cell", "Biology station: inside a plant cell", "science", "biology", "/science/electricity?station=biology",
          "At the biology station you take apart a plant cell model and inspect its parts.",
          lesson_id="science-lab-stations", world_id="science-lab", start_waypoint="biology",
          aliases=("plant cell", "cell", "biology station", "chloroplast", "chloroplasts", "organelles", "vacuole", "cell wall"), spoken="the plant cell station"),
    Topic("science.optics", "Optics and magnetism", "science", "physics", "/science", "Optics and magnetism stations are not built yet.",
          status="coming_soon", aliases=("optics", "magnetism", "magnet", "magnets", "lens", "lenses", "mirror"), closest="science.pendulum"),
    Topic("science.breadboard", "Breadboard Builder", "science", "breadboard", "/science", "The breadboard builder is not built yet.",
          status="coming_soon", aliases=("breadboard",), closest="science.circuit_workshop"),
    # ------------------------------------------------------------------ Indian history
    Topic("history.india.mohenjo_daro", "Mohenjo-daro", "history", "india", "/history/india?site=mohenjo-daro",
          "Mohenjo-daro was a planned city of the Indus (Harappan) civilisation, with brick houses, covered drains and the Great Bath, about 4,500 years ago.",
          lesson_id="history-india-indus", world_id="mohenjo-daro", tour_id="mohenjo_daro_intro", start_waypoint="street",
          aliases=("mohenjo-daro", "mohenjo daro", "mohenjodaro", "mohanjo daro", "mohenjo", "mohen jo daro", "moen jo daro", "mohanjodaro",
                   "मोहनजोदड़ो", "great bath", "harappan city"),
          related=("history.india.dholavira",)),
    Topic("history.india.dholavira", "Dholavira", "history", "india", "/history/india?site=dholavira",
          "Dholavira is a Harappan city in Kachchh, Gujarat, built of stone and known for its reservoirs and water management.",
          lesson_id="history-india-dholavira", world_id="dholavira", tour_id="dholavira_intro", start_waypoint="ground",
          aliases=("dholavira", "dhola veera", "dholaveera", "धोलावीरा", "kutch", "kachchh")),
    Topic("history.india.sanchi", "Sanchi stupa", "history", "india", "/history/india?site=sanchi",
          "The Great Stupa at Sanchi was begun in brick under Ashoka and later enlarged in stone, with four carved gateways.",
          lesson_id="history-india-sanchi", world_id="sanchi", tour_id="sanchi_intro", start_waypoint="approach",
          aliases=("sanchi", "sanchi stupa", "great stupa", "stupa", "साँची", "सांची", "ashoka", "ashokan pillar"), spoken="the Great Stupa at Sanchi"),
    Topic("history.india.later", "Later periods of Indian history", "history", "india", "/history",
          "Later periods such as the Mauryas, Guptas, Cholas and Mughals are not built as worlds yet.",
          status="coming_soon", aliases=("maurya", "mauryas", "mauryan", "gupta", "guptas", "chola", "cholas", "mughal", "mughals", "vijayanagara", "delhi sultanate"),
          closest="history.india.sanchi"),
    # ------------------------------------------------------------------ Ancient Egypt
    Topic("history.egypt.giza", "Giza Plateau", "history", "egypt", "/history/ancient-egypt",
          "The Giza Plateau holds the pyramids of Khufu, Khafre and Menkaure and the Great Sphinx, built in Egypt's Old Kingdom.",
          lesson_id="history-ancient-egypt", world_id="giza", tour_id="giza_intro", start_waypoint="start",
          aliases=("giza", "giza plateau", "pyramids", "pyramid", "egypt", "ancient egypt", "sphinx", "great sphinx", "khafre", "menkaure", "khufu", "misr"), spoken="the Giza Plateau"),
    Topic("history.egypt.great_pyramid", "Inside the Great Pyramid", "history", "egypt", "/history/ancient-egypt?place=interior",
          "Inside the Great Pyramid you can walk the mapped passages: the Descending Passage, the Grand Gallery and the King's Chamber.",
          lesson_id="history-ancient-egypt", world_id="pyramid-interior", tour_id="great_pyramid_interior", start_waypoint="entrance",
          aliases=("inside the great pyramid", "inside the pyramid", "great pyramid", "pyramid ke andar", "pyramid interior", "grand gallery", "king's chamber",
                   "kings chamber", "queen's chamber", "queens chamber", "subterranean chamber"), spoken="the inside of the Great Pyramid"),
    Topic("history.egypt.nile", "The Nile valley", "history", "egypt", "/history/ancient-egypt?place=nile",
          "The Nile's yearly flood left fertile black silt, so Egyptian farming followed three seasons: flood, growing and harvest.",
          lesson_id="history-ancient-egypt", aliases=("nile", "nile river", "river nile", "nile flood", "akhet", "kemet"), spoken="the Nile valley"),
    Topic("history.egypt.evidence", "How do we know? (Egypt evidence)", "history", "egypt", "/history/ancient-egypt?place=evidence",
          "Sort claims about the pyramids into evidence, interpretation and unsupported ideas.",
          lesson_id="history-ancient-egypt", aliases=("how do we know", "evidence sorting", "egypt evidence")),
    # ------------------------------------------------------------------ geography
    Topic("geography.ganga", "Follow the Ganga", "geography", "field-trip", "/geography/explorer?view=field&trip=ganga",
          "The Ganga begins as the Bhagirathi at the Gangotri glacier, crosses the northern plain and ends in the Sundarbans delta.",
          lesson_id="geography-explorer", world_id="field-ganga", tour_id="ganga_journey", start_waypoint="field:gaumukh",
          aliases=("ganga", "ganges", "the ganga", "ganga river", "ganga nadi", "गंगा", "river ganga", "bhagirathi", "gangotri", "gaumukh", "sundarbans", "delta", "deltas"), spoken="the Ganga, from glacier to delta"),
    Topic("geography.monsoon", "Monsoon on the Western Ghats", "geography", "field-trip", "/geography/explorer?view=field&trip=monsoon",
          "Moist south-west monsoon winds rise over the Western Ghats and drop heavy rain on the windward side, leaving a drier rain shadow to the east.",
          lesson_id="geography-explorer", world_id="field-monsoon", tour_id="monsoon_ghats", start_waypoint="field:ghats",
          aliases=("monsoon", "western ghats", "ghats", "rain shadow", "orographic rain", "orographic rainfall", "baarish", "barish"), spoken="the monsoon on the Western Ghats"),
    Topic("geography.landforms", "Himalaya, Deccan and Thar", "geography", "field-trip", "/geography/explorer?view=field&trip=landforms",
          "Compare three landscapes: the sandy Thar desert, the old worn Deccan plateau and the high young Himalaya.",
          lesson_id="geography-explorer", world_id="field-landforms", tour_id="landforms", start_waypoint="field:thar",
          aliases=("himalaya", "himalayas", "himalayas vs deccan", "deccan", "deccan plateau", "plateau", "plain", "plateau and plain", "thar", "thar desert", "desert", "landforms", "mountains"), spoken="the Thar, the Deccan and the Himalaya"),
    Topic("geography.globe", "Earth Explorer globe", "geography", "globe", "/geography/explorer",
          "A 3D globe with countries, rivers, India's physical regions and the monsoon.",
          lesson_id="geography-explorer", aliases=("globe", "earth", "world map", "earth explorer", "india map", "map of india"), spoken="the Earth Explorer globe"),
    Topic("geography.terrain", "Terrain and elevation", "geography", "terrain", "/geography/explorer?view=terrain",
          "3D relief from elevation data, with elevation profiles in metres.",
          lesson_id="geography-explorer", aliases=("terrain", "elevation", "elevation profile", "relief", "terrain view"), spoken="the terrain view"),
    Topic("geography.continents", "Continents and oceans", "geography", "globe", "/geography/explorer?set=world",
          "Find the seven continents and the oceans on the globe.",
          lesson_id="geography-explorer", aliases=("continents", "oceans", "continents and oceans", "seven continents"), spoken="the continents and oceans"),
)

TOPIC_INDEX = {t.id: t for t in TOPICS}

#: Groups that mean more than one site: ask which one instead of guessing.
AMBIGUOUS: dict[str, tuple[str, ...]] = {
    "indus valley": ("history.india.mohenjo_daro", "history.india.dholavira"),
    "indus valley civilisation": ("history.india.mohenjo_daro", "history.india.dholavira"),
    "indus valley civilization": ("history.india.mohenjo_daro", "history.india.dholavira"),
    "harappa": ("history.india.mohenjo_daro", "history.india.dholavira"),
    "harappan": ("history.india.mohenjo_daro", "history.india.dholavira"),
    "harappan civilisation": ("history.india.mohenjo_daro", "history.india.dholavira"),
    "indus": ("history.india.mohenjo_daro", "history.india.dholavira"),
}


@dataclass(frozen=True)
class Waypoint:
    id: str
    label: str
    aliases: tuple[str, ...] = ()


#: Waypoints per walkable world. IDs mirror frontend `worlds/*.tsx` WorldDef.waypoints (checked by tests).
WORLD_WAYPOINTS: dict[str, tuple[Waypoint, ...]] = {
    "science-lab": (
        Waypoint("door", "Entrance", ("entrance", "door")),
        Waypoint("shelf", "Component shelf", ("shelf", "component shelf", "components")),
        Waypoint("electricity", "Electricity bench", ("electricity bench", "battery", "bulb", "workbench", "bench")),
        Waypoint("workshop", "Circuit Workshop bench", ("workshop bench", "circuit workshop bench")),
        Waypoint("physics", "Physics station", ("physics station", "pendulum")),
        Waypoint("chemistry", "Chemistry station", ("chemistry station", "particle chamber")),
        Waypoint("biology", "Biology station", ("biology station", "plant cell", "cell")),
    ),
    "mohenjo-daro": (
        Waypoint("street", "Main street", ("main street", "street", "road")),
        Waypoint("drain", "Covered drain", ("drain", "drains", "drainage", "drainage channel", "covered drain", "naali", "nali")),
        Waypoint("well", "Street well", ("well", "street well", "kuan", "kuaan")),
        Waypoint("house", "Courtyard house", ("house", "courtyard", "courtyard house", "ghar")),
        Waypoint("artefacts", "Artefact benches", ("artefacts", "artifacts", "seal", "seals", "beads", "weights", "pottery")),
        Waypoint("citadel", "Western mound (stairs)", ("citadel", "mound", "western mound")),
        Waypoint("bath", "Great Bath", ("great bath", "bath")),
        Waypoint("granary", "Great Hall podium", ("granary", "great hall")),
    ),
    "dholavira": (
        Waypoint("ground", "Open ground", ("open ground", "ground", "stadium")),
        Waypoint("castle", "Castle north gate", ("castle", "citadel", "north gate", "gate")),
        Waypoint("castle-top", "On the castle", ("top of the castle", "castle top")),
        Waypoint("reservoir", "Eastern reservoir", ("reservoir", "reservoirs", "tank", "water tank")),
        Waypoint("bailey", "Bailey", ("bailey",)),
        Waypoint("middle-town", "Middle town", ("middle town",)),
        Waypoint("lower-town", "Lower town", ("lower town",)),
        Waypoint("stream", "Mansar stream", ("stream", "mansar")),
        Waypoint("dam", "Check dam", ("dam", "check dam")),
    ),
    "sanchi": (
        Waypoint("approach", "Southern approach", ("approach", "start")),
        Waypoint("torana-south", "South gateway", ("south gateway", "gateway", "torana", "south gate")),
        Waypoint("pillar", "Ashokan pillar", ("pillar", "ashokan pillar", "ashoka pillar")),
        Waypoint("path", "Processional path", ("path", "processional path")),
        Waypoint("stairs", "Foot of the stairs", ("stairs", "staircase")),
        Waypoint("terrace", "On the terrace", ("terrace", "medhi")),
        Waypoint("north", "North gateway", ("north gateway", "north gate")),
    ),
    "giza": (
        Waypoint("start", "North of the Great Pyramid", ("start", "north side")),
        Waypoint("stair", "Stair to the pyramid entrance", ("pyramid entrance", "entrance", "stair")),
        Waypoint("khafre", "Pyramid of Khafre", ("khafre", "pyramid of khafre", "second pyramid")),
        Waypoint("menkaure", "Pyramid of Menkaure", ("menkaure", "third pyramid")),
        Waypoint("sphinx", "In front of the Sphinx", ("sphinx", "great sphinx")),
        Waypoint("causeway", "Valley Temple", ("valley temple", "causeway")),
        Waypoint("cemeteries", "Western mastaba field", ("mastaba", "mastabas", "cemetery", "tombs")),
        Waypoint("workers", "Workers' town", ("workers town", "workers' town", "workers", "lost city")),
        Waypoint("south", "South-west viewpoint", ("viewpoint", "all three pyramids")),
    ),
    "pyramid-interior": (
        Waypoint("entrance", "Original entrance", ("entrance", "original entrance", "pyramid entrance")),
        Waypoint("descending", "Descending Passage", ("descending passage",)),
        Waypoint("link", "Opening to the visitors' route", ("visitors route", "visitors' route", "tunnel")),
        Waypoint("plugs", "Below the granite plugs", ("granite plugs", "plugs")),
        Waypoint("subterranean", "Subterranean Chamber", ("subterranean chamber", "subterranean")),
        Waypoint("ascending", "Ascending Passage", ("ascending passage",)),
        Waypoint("gallery", "Foot of the Grand Gallery", ("grand gallery", "gallery")),
        Waypoint("queens", "'Queen's Chamber'", ("queen's chamber", "queens chamber")),
        Waypoint("gallery-top", "Top of the Grand Gallery", ("top of the grand gallery", "top of the gallery")),
        Waypoint("kings", "King's Chamber", ("king's chamber", "kings chamber", "king chamber")),
    ),
}

#: Field trips are worlds made of stops (each stop is its own terrain patch).
FIELD_STOPS: dict[str, tuple[Waypoint, ...]] = {
    "field-ganga": (
        Waypoint("field:gaumukh", "Gaumukh", ("gaumukh", "source", "glacier", "gangotri")),
        Waypoint("field:devprayag", "Devprayag", ("devprayag", "confluence")),
        Waypoint("field:haridwar", "Haridwar", ("haridwar",)),
        Waypoint("field:varanasi", "Varanasi", ("varanasi", "banaras", "kashi")),
        Waypoint("field:sundarbans", "Sundarbans", ("sundarbans", "delta", "mouth")),
    ),
    "field-monsoon": (Waypoint("field:ghats", "Western Ghats", ("ghats", "western ghats")),),
    "field-landforms": (
        Waypoint("field:thar", "Thar Desert", ("thar", "desert")),
        Waypoint("field:deccan", "Deccan Plateau", ("deccan", "plateau")),
        Waypoint("field:gaumukh", "Himalaya at Gaumukh", ("himalaya", "himalayas", "mountain")),
    ),
}


TERMINALS = ("battery.pos", "battery.neg", "bulb.a", "bulb.b", "switch.a", "switch.b")
ANY_WORLD = "*"


@dataclass(frozen=True)
class Control:
    """One thing a voice command may do. FROZEN CONTRACT (docs/contracts/VOICE_CONTRACTS.md): ids, values and params."""

    id: str
    world_id: str
    label: str
    #: allowed `value`s; empty with number=None means the control takes no value
    values: tuple[str, ...] = ()
    confirm: bool = False
    #: inclusive range when `value` is a number (sent as text)
    number: tuple[float, float] | None = None
    unit: str = ""
    #: named arguments and their allowed values
    params: tuple[tuple[str, tuple[str, ...]], ...] = ()
    #: arguments that may be left out
    optional: tuple[str, ...] = ()
    reversible: bool = True


#: Simulation and scene controls a voice command may operate. Execution happens in the world, which re-checks.
CONTROLS: tuple[Control, ...] = (
    # ------------------------------------------------------------------ science laboratory
    Control("lab.switch", "science-lab", "Knife switch", ("close", "open")),
    Control("lab.connect", "science-lab", "Connect two terminals", params=(("from", TERMINALS), ("to", TERMINALS))),
    Control("lab.disconnect", "science-lab", "Remove a wire", ("last", "between"), params=(("from", TERMINALS), ("to", TERMINALS)), optional=("from", "to")),
    Control("lab.undo", "science-lab", "Undo the last change"),
    Control("lab.pick", "science-lab", "Pick up a component", ("battery", "switch", "bulb")),
    Control("lab.place", "science-lab", "Place the component on the bench"),
    Control("lab.status", "science-lab", "Explain the circuit", reversible=False),
    Control("lab.demo", "science-lab", "Show me how (demonstration)"),
    Control("lab.reset", "science-lab", "Reset the experiment", (), confirm=True, reversible=False),
    Control("chemistry.state", "science-lab", "Particle chamber state", ("solid", "liquid", "gas")),
    Control("chemistry.temperature", "science-lab", "Chamber temperature", number=(-20, 120), unit="degrees Celsius"),
    Control("physics.length", "science-lab", "Pendulum length", number=(20, 100), unit="centimetres"),
    Control("physics.mass", "science-lab", "Pendulum mass", number=(100, 500), unit="grams"),
    Control("physics.time", "science-lab", "Time one swing", reversible=False),
    Control("biology.part", "science-lab", "Plant cell part", ("wall", "membrane", "nucleus", "vacuole", "chloroplast", "mitochondrion")),
    # ------------------------------------------------------------------ Indian history
    Control("dholavira.season", "dholavira", "Season", ("monsoon", "dry")),
    Control("sanchi.phase", "sanchi", "Building phase", ("ashoka", "shunga", "satavahana")),
    Control("mohenjo.drain_covers", "mohenjo-daro", "Drain covers", ("lift", "replace")),
    Control("mohenjo.inspect", "mohenjo-daro", "Inspect an object", ("street", "drain", "well", "house", "seal", "weights", "beads", "pottery", "citadel", "bath", "granary", "stupa")),
    Control("dholavira.inspect", "dholavira", "Inspect an object", ("ground", "castle", "signboard", "reservoir", "bailey", "middle-town", "lower-town", "stream", "dam")),
    Control("sanchi.inspect", "sanchi", "Inspect an object", ("torana-south", "pillar", "vedika", "anda", "medhi", "harmika", "torana-north")),
    Control("mohenjo.plan", "mohenjo-daro", "City plan", ("show", "hide")),
    Control("dholavira.plan", "dholavira", "Overview model", ("show", "hide")),
    Control("sanchi.plan", "sanchi", "Overview model", ("show", "hide")),
    # ------------------------------------------------------------------ ancient Egypt
    Control("giza.view", "giza", "Time view", ("today", "old-kingdom")),
    Control("giza.inspect", "giza", "Inspect a monument", ("great", "khafre", "menkaure", "sphinx", "causeway", "cemeteries", "workers")),
    Control("giza.enter", "giza", "Enter the Great Pyramid"),
    Control("pyramid.inspect", "pyramid-interior", "Inspect a place", ("entrance", "descending", "plugs", "tunnel", "subterranean", "ascending", "queens", "gallery", "ante", "kings")),
    Control("pyramid.section", "pyramid-interior", "Section map", ("show", "hide")),
    Control("pyramid.voids", "pyramid-interior", "Detected voids on the map", ("show", "hide")),
    Control("pyramid.exit", "pyramid-interior", "Leave the pyramid"),
    Control("nile.season", "egypt-nile", "Nile season", ("akhet", "peret", "shemu")),
    # ------------------------------------------------------------------ geography
    Control("geo.monsoon", "field-monsoon", "Monsoon", ("start", "stop")),
    Control("geo.view", "geo-explorer", "View", ("globe", "map", "terrain")),
    Control("geo.layer", "geo-explorer", "Map layer", ("on", "off"), params=(("layer", ("borders", "continents", "rivers", "regions", "monsoon", "graticule")),)),
    Control("geo.region", "geo-explorer", "Region of India", ("himalayas", "plains", "thar", "deccan", "western-ghats", "eastern-ghats")),
    Control("geo.river", "geo-explorer", "River", ("ganga", "yamuna", "brahmaputra", "indus", "narmada", "krishna", "nile", "amazon", "yangtze", "mississippi", "congo", "danube", "volga", "mekong", "niger", "murray", "parana", "huang-he")),
    Control("geo.ganga_point", "geo-explorer", "End of the Ganga", ("source", "mouth")),
    Control("geo.terrain", "geo-explorer", "Terrain region", ("india", "himalaya", "western-ghats")),
    Control("geo.profile", "geo-explorer", "Elevation profile", ("himalaya-ns", "ghats-ew", "india-ns")),
)
CONTROL_INDEX = {c.id: c for c in CONTROLS}


def waypoints_of(world_id: str | None) -> tuple[Waypoint, ...]:
    if not world_id:
        return ()
    return WORLD_WAYPOINTS.get(world_id) or FIELD_STOPS.get(world_id) or ()


def public_catalog() -> dict:
    """What the browser may see: IDs, titles, routes and aliases. Nothing secret, nothing executable."""
    return {
        "topics": [
            {
                "id": t.id, "title": t.title, "subject": t.subject, "module": t.module, "route": t.route, "status": t.status,
                "world_id": t.world_id, "tour_id": t.tour_id, "start_waypoint": t.start_waypoint, "aliases": list(t.aliases),
                "related": list(t.related), "closest": t.closest, "summary": t.summary,
            }
            for t in TOPICS
        ],
        "worlds": {w: [{"id": p.id, "label": p.label} for p in ps] for w, ps in {**WORLD_WAYPOINTS, **FIELD_STOPS}.items()},
        "controls": [{"id": c.id, "world_id": c.world_id, "label": c.label, "values": list(c.values), "confirm": c.confirm,
             "number": list(c.number) if c.number else None, "unit": c.unit, "params": {k: list(v) for k, v in c.params}, "optional": list(c.optional),
             "reversible": c.reversible}
            for c in CONTROLS
        ],
    }
