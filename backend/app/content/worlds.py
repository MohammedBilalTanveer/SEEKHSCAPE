"""Content for the walkable worlds: object-level questions (what Chirag asks about the thing being inspected),
extra exploration missions, and the Physics / Chemistry / Biology stations of the science laboratory.

Everything here is deterministic rubric content. Object questions cite facts already in their lesson.
"""
from app.content.schema import Fact, GuideMission, Lesson, ObjectPrompt, Source

S = dict


def I(id_: str, label: str, *patterns: str, n: int = 1) -> dict:
    return {"id": id_, "label": label, "patterns": list(patterns), "min_matches": n}


def Q(object_id: str, question: str, ideas: list[dict], facts: list[str], praise: str, required: int = 1) -> ObjectPrompt:
    return ObjectPrompt.model_validate({"object_id": object_id, "question": question, "ideas": ideas, "required": required, "fact_ids": facts, "praise": praise})


# ------------------------------------------------------------------------------------------- object questions
OBJECT_PROMPTS: dict[str, list[ObjectPrompt]] = {
    "history-india-indus": [
        Q("street", "You are on the main street. Compare it with the side lanes: what does the layout suggest about planning?",
          [I("straight", "straight streets meeting at right angles", r"straight", r"right angle", r"grid", r"plan"), I("width", "the main street is wider than the lanes", r"wide", r"narrow", r"broad", r"lane", r"bigger")],
          ["grid", "bricks"], "Yes: the width and the straight lines are physical evidence of planning."),
        Q("drain", "You are standing beside a covered drain. Why would a city build this beneath its street, and why cover it?",
          [I("waste", "it carries waste water away", r"waste", r"dirty", r"sewage", r"water", r"rain"), I("cover", "covers keep the street usable and can be lifted for cleaning", r"cover", r"clean", r"smell", r"walk", r"fall", r"lift", r"slab")],
          ["drains"], "Good reasoning from the structure: the channel moves water and the slabs can be lifted."),
        Q("well", "Look down this brick-lined well. What does a well beside the street tell you about how people got water?",
          [I("access", "people had water close to home", r"close", r"near", r"home", r"house", r"access", r"easy", r"share", r"public"), I("ground", "water came from underground", r"ground", r"under", r"dig", r"deep", r"below")],
          ["wells"], "Right: wells in and beside houses gave people water without a long walk."),
        Q("house", "You are inside a courtyard house. How is this space different from the street outside?",
          [I("private", "it is private and enclosed", r"private", r"inside", r"closed", r"enclosed", r"family", r"wall"), I("court", "rooms are arranged around an open courtyard", r"courtyard", r"open", r"room", r"light", r"air")],
          ["wells", "bricks", "model"], "Well observed: the house turns inwards to its courtyard. The exact room plan here is inferred."),
        Q("bath", "You are at the Great Bath. Which building features would help it hold water?",
          [I("tight", "gypsum, bitumen and tight brickwork make it watertight", r"bitumen", r"tar", r"gypsum", r"plaster", r"watertight", r"waterproof", r"leak", r"tight"), I("form", "it is a sunken brick tank with steps", r"sunken", r"tank", r"pool", r"brick", r"step", r"deep")],
          ["bath", "bath_use"], "Yes. Those features are evidence. What the bath was used for is an interpretation."),
        Q("granary", "This podium is often called the 'Granary'. What evidence would you need before accepting that name?",
          [I("grain", "remains of stored grain or storage equipment", r"grain", r"seed", r"wheat", r"barley", r"stor", r"crop", r"remains"), I("doubt", "the name is debated and not proven", r"debate", r"not (sure|certain|proven)", r"don'?t know", r"uncertain", r"hall", r"no evidence", r"evidence")],
          ["granary"], "Exactly the right question to ask: no clear evidence of stored grain has been found."),
        Q("citadel", "You are on the raised western mound. Why might some buildings have been placed on high ground?",
          [I("flood", "protection from floods", r"flood", r"water", r"river", r"safe"), I("importance", "to mark important or public buildings", r"important", r"public", r"special", r"power", r"rule", r"see", r"visible")],
          ["citadel", "model"], "Both are reasonable interpretations; the evidence shows the mound, not the reason."),
        Q("seal", "Hold this seal up to the light. What can it tell us, and what can it not tell us yet?",
          [I("use", "seals may have marked goods or ownership", r"mark", r"own", r"trade", r"goods", r"stamp", r"identity", r"animal"), I("script", "the script is undeciphered", r"script", r"writing", r"read", r"decipher", r"sign", r"language")],
          ["seals", "script"], "Good: the object is evidence, but the signs cannot be read yet."),
        Q("weights", "These weights come in standard sizes. Why does that matter?",
          [I("fair", "standard weights make exchange fair and regulated", r"fair", r"trade", r"exchange", r"market", r"same", r"measure", r"standard", r"regulat")],
          ["weights"], "Yes: standard sizes suggest regulated exchange."),
        Q("beads", "Beads like these were found as far away as Susa. What does that suggest?",
          [I("trade", "long-distance trade or contact", r"trade", r"travel", r"far", r"contact", r"exchange", r"merchant")],
          ["trade"], "Right: finds far from where they were made point to long-distance contact."),
    ],
    "history-india-dholavira": [
        Q("stream", "This stream only flows in the rainy season. What problem does that create for a city?",
          [I("dry", "no water for most of the year", r"dry", r"no water", r"less water", r"rest of the year", r"short", r"season"), I("store", "water must be stored", r"stor", r"save", r"keep", r"collect", r"reservoir")], ["setting", "dams"], "Exactly: a seasonal stream makes storage essential."),
        Q("dam", "What did this check dam do to the water?", [I("divert", "slowed and turned it towards the city", r"divert", r"turn", r"slow", r"block", r"stop", r"channel", r"direct", r"guide")], ["dams"], "Yes: it slowed the flow and diverted it towards the reservoirs."),
        Q("reservoir", "Look at the size and the stone steps. Why was the reservoir built this deep and lined with stone?",
          [I("hold", "to hold a lot of water for the dry season", r"hold", r"store", r"lot", r"more water", r"dry season", r"capacity", r"deep"), I("seal", "stone lining keeps the sides firm and the water in", r"strong", r"firm", r"leak", r"collapse", r"stone", r"seep")], ["reservoirs", "stone"], "Good: depth stores water and stone keeps the sides firm."),
        Q("castle", "You climbed to the castle. What can you control or protect from up here?", [I("view", "a view over the streams, reservoirs and town", r"see", r"view", r"watch", r"control", r"protect", r"guard", r"water")], ["layout", "stone"], "A fair interpretation. The fortification is evidence; who lived here is not certain."),
        Q("ground", "This open ground has been called a stadium, a market and a ceremonial ground. What would help decide?", [I("evidence", "objects or structures that show its use", r"object", r"find", r"evidence", r"artefact", r"artifact", r"remains", r"seat", r"debate", r"not sure")], ["ground"], "Right: without clear finds, its use stays debated."),
        Q("middle-town", "How are these streets similar to Mohenjo-daro's, and how is the material different?", [I("stone", "stone instead of brick", r"stone", r"brick"), I("plan", "planned, straight streets", r"plan", r"straight", r"grid", r"street")], ["layout", "stone"], "Yes: a planned town, but built in stone."),
        Q("signboard", "Ten large signs were found here. Can we say it was a signboard?", [I("unread", "we cannot read the signs, so its purpose is interpretation", r"cannot", r"can'?t", r"not read", r"decipher", r"interpret", r"maybe", r"don'?t know")], ["signboard"], "Well said: the find is evidence, the word 'signboard' is interpretation."),
    ],
    "history-india-sanchi": [
        Q("anda", "Walk around the dome. How do you know it was not built all at once?", [I("phases", "a smaller brick stupa was enlarged and cased in stone", r"brick", r"stone", r"enlarg", r"bigger", r"phase", r"inside", r"cas", r"later")], ["ashoka_phase", "shunga_phase"], "Yes: the stone casing encloses Ashoka's smaller brick dome."),
        Q("harmika", "Look up at the railing and umbrellas on top. Where else on the monument do you see the same railing design?", [I("rail", "the ground railing and terrace railing", r"ground", r"vedika", r"railing", r"around", r"path", r"terrace", r"bottom", r"stair")], ["parts"], "Right: the same post-and-rail design repeats at three levels."),
        Q("medhi", "You climbed to the terrace. What is this raised path for?", [I("walk", "for walking around the stupa", r"walk", r"around", r"circle", r"pradakshina", r"circumambul", r"path", r"worship")], ["parts"], "Yes: visitors walk around the stupa on this terrace and on the ground path."),
        Q("vedika", "This stone railing copies a wooden fence. What clues show that?", [I("wood", "posts and bars slotted together like timber", r"wood", r"timber", r"post", r"bar", r"slot", r"joint", r"fence", r"cross")], ["parts", "shunga_phase"], "Well spotted: the joints imitate carpentry in stone."),
        Q("torana-south", "This gateway was added long after the dome. What might the donors want visitors to notice here?", [I("entrance", "it marks the entrance", r"entrance", r"enter", r"gate", r"door"), I("story", "its carvings told stories and recorded gifts", r"story", r"stories", r"carv", r"teach", r"gift", r"inscri", r"donor", r"honou?r")], ["toranas", "inscriptions"], "Good. The real carvings are not reproduced in this model, so check photographs for the details."),
        Q("pillar", "Only a stump of this pillar stands. How does it help date the site?", [I("edict", "its Ashokan inscription dates it", r"inscri", r"edict", r"ashoka", r"brahmi", r"writing", r"maurya")], ["pillar"], "Yes: the inscription ties the site to Ashoka."),
    ],
    "history-ancient-egypt": [
        Q("great", "You are at the foot of the Great Pyramid. What do the visible blocks tell you about how its surface has changed?", [I("casing", "the smooth outer casing has been removed", r"casing", r"smooth", r"outer", r"removed", r"taken", r"core", r"rough", r"step")], ["khufu", "casing", "size"], "Yes: you are looking at the core. The smooth limestone casing is mostly gone."),
        Q("khafre", "Look at the top of this pyramid. Why is it different from the lower part?", [I("casing", "some casing stones survive near the top", r"casing", r"smooth", r"original", r"surviv", r"cover", r"top")], ["khafre_casing", "giza_group"], "Right: Khafre's pyramid still keeps casing near its top."),
        Q("menkaure", "The lowest courses here are a different colour. Which stone is it, and what does using it suggest?", [I("granite", "red granite", r"granite", r"red", r"pink", r"aswan"), I("effort", "it took effort to bring and shape", r"far", r"effort", r"transport", r"hard", r"special", r"importan", r"nile", r"boat")], ["menkaure_granite", "giza_group"], "Yes: granite was brought a long way and is hard to work."),
        Q("sphinx", "The Sphinx was not built from blocks like the pyramids. How was it made?", [I("carved", "carved from the bedrock", r"carv", r"cut", r"bedrock", r"rock", r"one piece", r"quarry")], ["sphinx", "sphinx_facts"], "Exactly: it was carved from the plateau's own rock."),
        Q("causeway", "This raised road links two temples. Why might a causeway be needed here?", [I("link", "to link the valley temple with the mortuary temple", r"link", r"connect", r"join", r"temple", r"pyramid", r"road", r"process", r"carry", r"move")], ["causeway"], "Yes: it joins the Valley Temple to the temple beside the pyramid."),
        Q("cemeteries", "These low tombs stand in rows. What does that suggest about the people buried here?", [I("order", "they were planned for officials or family near the king", r"plan", r"row", r"official", r"family", r"royal", r"king", r"importan", r"noble")], ["cemeteries"], "A sound interpretation from the layout."),
        Q("workers", "You are at the workers' town. What does evidence of bakeries and houses tell us about the builders?", [I("fed", "they were fed, housed and organised", r"fed", r"food", r"bread", r"bak", r"house", r"organi", r"paid", r"care", r"live")], ["lost_city", "workers"], "Yes: the town points to organised, supplied work crews."),
        Q("entrance", "The original entrance is high on the north face. What do the huge slanted stones above it do?", [I("load", "they spread the weight above the opening", r"weight", r"load", r"support", r"hold", r"press", r"spread", r"strong")], ["entrance"], "Good engineering thinking: the gabled stones carry the load around the opening."),
        Q("descending", "You are in the Descending Passage. What do you notice about its size and slope?", [I("low", "it is low and narrow", r"low", r"narrow", r"small", r"crouch", r"bend", r"tight"), I("slope", "it slopes down steeply at about 26 degrees", r"slope", r"steep", r"down", r"26", r"angle")], ["descending"], "Yes: about 1.05 m wide and 1.2 m high, at roughly 26 degrees."),
        Q("plugs", "These granite blocks fill the lower Ascending Passage. Why would builders place them here?", [I("block", "to seal the passage", r"block", r"seal", r"close", r"stop", r"protect", r"shut")], ["ascending"], "Yes: they sealed the way up. Today's route goes around them."),
        Q("subterranean", "What clues show that this chamber was never finished?", [I("rough", "the rock is rough and uneven", r"rough", r"uneven", r"unfinished", r"lump", r"block", r"half", r"not smooth")], ["subterranean"], "Right: the half-cut rock shows work stopped."),
        Q("ascending", "You have passed the plugs and are climbing. What would carrying heavy things up here have been like?", [I("hard", "difficult: low, narrow and steep", r"difficult", r"hard", r"low", r"narrow", r"steep", r"heavy", r"tight")], ["ascending"], "Yes: the passage is only about 1.2 m high."),
        Q("queens", "This is called the Queen's Chamber. Is the name good evidence that a queen was buried here?", [I("name", "no, the name was given later", r"\bno\b", r"not", r"name", r"later", r"convention", r"no evidence")], ["queens_room", "queens_name"], "Exactly: the name is a later convention."),
        Q("gallery", "You are inside the Grand Gallery. Look up: how do the walls change as they rise?", [I("corbel", "each course steps inward (corbelling)", r"inward", r"corbel", r"step", r"closer", r"narrow", r"lean", r"overhang")], ["gallery"], "Yes: seven corbelled courses step inward as they rise."),
        Q("ante", "Look at the grooves in the side walls. What were they for?", [I("portcullis", "to hold sliding granite slabs", r"portcullis", r"slab", r"slide", r"door", r"block", r"drop", r"granite")], ["antechamber"], "Yes: granite portcullis slabs were lowered in the grooves."),
        Q("kings", "Touch the walls of the King's Chamber. How is this room different from the passages you came through?", [I("granite", "it is built of granite", r"granite", r"dark", r"hard", r"red", r"different stone"), I("coffer", "it holds the granite coffer", r"coffer", r"sarcophag", r"box")], ["kings", "relieving"], "Yes: it is the pyramid's granite room."),
    ],
    "geography-explorer": [
        Q("field:gaumukh", "You are standing near the Ganga's source. Why does a river begin here?", [I("ice", "glacier ice melts", r"glacier", r"ice", r"melt", r"snow"), I("high", "the land is high, so water flows down", r"high", r"mountain", r"slope", r"steep", r"down", r"gravity")], ["ganga", "himalayas"], "Yes: meltwater from the Gangotri glacier starts the Bhagirathi."),
        Q("field:devprayag", "Two rivers meet here. What changes after the Alaknanda joins the Bhagirathi?", [I("name", "the river is called the Ganga", r"ganga", r"name", r"called"), I("more", "it carries more water", r"more", r"bigger", r"larger", r"wider", r"volume", r"join")], ["ganga"], "Right: from this confluence the river is called the Ganga."),
        Q("field:haridwar", "The river leaves the hills here. What happens to its speed and to what it carries?", [I("slow", "it slows down", r"slow", r"calm", r"flat", r"gentle"), I("drop", "it drops sediment and builds the plain", r"drop", r"deposit", r"sediment", r"silt", r"sand", r"alluvi")], ["plains", "ganga"], "Yes: slower water drops its load, and that builds the plain."),
        Q("field:varanasi", "Look at how flat the land is. Why is the Indo-Gangetic plain so fertile?", [I("silt", "rivers laid down alluvium", r"alluvi", r"silt", r"sediment", r"deposit", r"mud", r"flood", r"river")], ["plains"], "Exactly: the plain is built from river alluvium."),
        Q("field:sundarbans", "You are in the delta. How did this land form?", [I("delta", "the river drops sediment as it reaches the sea and splits into channels", r"sediment", r"deposit", r"silt", r"delta", r"split", r"branch", r"sea", r"channel", r"mud")], ["ganga_mouth"], "Yes: sediment dropped near the sea builds the delta."),
        Q("field:ghats", "Stand on the crest. Which side is greener and why?", [I("wind", "the western side faces the moist monsoon wind", r"west", r"wind", r"arabian", r"monsoon", r"moist"), I("rise", "air rises, cools and drops rain", r"rise", r"cool", r"rain", r"lift", r"condens")], ["orographic"], "Yes: the windward western side gets the rain."),
        Q("field:thar", "What shapes the land here, and why is there so little water?", [I("wind", "wind shapes sand into dunes", r"wind", r"dune", r"sand"), I("rain", "very little rain falls", r"rain", r"dry", r"arid", r"20 ?cm")], ["thar"], "Yes: wind builds the dunes and the rain is scarce."),
        Q("field:deccan", "How is this plateau different from the Himalayan slopes you saw?", [I("flat", "it is flatter and lower", r"flat", r"low", r"level", r"gentle"), I("old", "its rocks are much older", r"old", r"ancient", r"gondwana", r"granite", r"metamorph")], ["deccan", "himalayas"], "Yes: an old, worn plateau against young fold mountains."),
        Q("profile", "You measured the height at several points. What does the profile show?", [I("change", "how the height changes along the line", r"high", r"low", r"rise", r"fall", r"drop", r"increase", r"decrease", r"metre", r"\bm\b", r"steep", r"flat")], ["terrain_data"], "Good: you read the land as numbers."),
    ],
}

# ------------------------------------------------------------------------------------------- extra missions
EXTRA_MISSIONS: dict[str, list[GuideMission]] = {
    "history-india-indus": [GuideMission.model_validate(S(
        id="indus_water", title="Discover Water Management", objective="Follow water through the city: well, house, drain and Great Bath.",
        prompt="Trace how water could move through this part of the city, and explain why that mattered in a crowded settlement.",
        ideas=[I("supply", "wells supplied water close to homes", r"well", r"supply", r"fetch"), I("away", "drains carried waste water away", r"drain", r"waste", r"away", r"dirty"), I("bath", "the Great Bath was built to hold water", r"great bath", r"\bbath\b", r"bitumen", r"watertight"), I("health", "it kept a crowded city clean and healthy", r"clean", r"health", r"disease", r"hygien", r"crowd", r"sanitation", r"smell")],
        required=3, required_visits=["well", "house", "drain", "bath"], allowed_visits=["street", "citadel", "granary", "seal", "weights", "beads", "pottery"], fact_ids=["wells", "drains", "bath"],
        follow_ups={"away": "Where did used water go after it left a house?", "health": "Why does moving waste water away matter when many people live close together?"},
        praise="You traced the water from wells to drains and explained why it mattered."))],
    "geography-explorer": [
        GuideMission.model_validate(S(
            id="geo_field_ganga", title="Field Trip: Follow the Ganga", objective="Walk five places along the Ganga, from glacier to delta, and describe how the river and the land change.",
            prompt="Describe how the river and the land change from Gaumukh to the Sundarbans.",
            ideas=[I("source", "it starts at a glacier in high mountains", r"glacier", r"gaumukh", r"gangotri", r"ice", r"mountain", r"source"), I("join", "tributaries join it", r"join", r"tributar", r"meet", r"confluence", r"alaknanda", r"devprayag"), I("plain", "it slows on the flat plain and deposits alluvium", r"plain", r"flat", r"slow", r"alluvi", r"silt", r"deposit"), I("delta", "it splits into a delta and reaches the sea", r"delta", r"sundarban", r"sea", r"bay of bengal", r"mouth")],
            required=3, required_visits=["field:gaumukh", "field:devprayag", "field:haridwar", "field:varanasi", "field:sundarbans"], allowed_visits=["profile", "measure"], fact_ids=["ganga", "plains", "ganga_mouth"],
            follow_ups={"join": "What happened at Devprayag?", "plain": "What does the river do when the land becomes flat?", "delta": "What does the land look like where the river meets the sea?"},
            praise="You followed the river from glacier to delta and linked its course to the land.")),
        GuideMission.model_validate(S(
            id="geo_field_monsoon", title="Field Trip: Monsoon on the Ghats", objective="Start the monsoon, read the three rain gauges and explain the rain shadow.",
            prompt="Explain why the coast and the western slope get heavy rain while the land behind the Ghats stays drier.",
            ideas=[I("wind", "moist wind arrives from the Arabian Sea", r"wind", r"arabian", r"moist", r"sea", r"south.?west"), I("rise", "the Ghats force it to rise and cool", r"rise", r"rising", r"forced", r"lift", r"cool", r"up"), I("rain", "rain falls on the windward side", r"rain", r"windward", r"west"), I("shadow", "the leeward side is in a rain shadow", r"shadow", r"leeward", r"behind", r"dry", r"drier", r"east")],
            required=3, required_visits=["field:ghats", "sim:monsoon", "gauge:coast", "gauge:crest", "gauge:lee"], allowed_visits=["profile", "measure"], fact_ids=["orographic", "sw_monsoon", "ghats"],
            follow_ups={"rise": "What happens to moist air when it reaches the Ghats?", "shadow": "Why did the gauge behind the crest collect less?"},
            praise="You used the gauges to explain orographic rain and the rain shadow.")),
        GuideMission.model_validate(S(
            id="geo_field_landforms", title="Field Trip: Desert, Plateau, Mountain", objective="Visit the Thar, the Deccan and the Himalaya, and compare what shaped each landscape.",
            prompt="Compare the desert, the plateau and the mountains you visited: their height, their shape and what formed them.",
            ideas=[I("desert", "desert: dry, wind-blown sand dunes", r"desert", r"thar", r"sand", r"dune", r"dry"), I("plateau", "plateau: old, flat-topped, worn rock", r"plateau", r"deccan", r"flat", r"old"), I("mountain", "mountains: young, high, folded", r"mountain", r"himalaya", r"fold", r"young", r"collid", r"high")],
            required=3, required_visits=["field:thar", "field:deccan", "field:gaumukh"], allowed_visits=["profile", "measure"], fact_ids=["thar", "deccan", "himalayas"],
            follow_ups={"plateau": "How would you describe the surface of the Deccan?", "mountain": "How did the Himalaya form?"},
            praise="You compared three landforms using what you saw and measured.")),
    ],
}

# ------------------------------------------------------------------------------------------- laboratory stations
STATIONS = Lesson.model_validate({
    "id": "science-lab-stations", "subject": "science", "topic": "stations", "title": "Laboratory Stations", "grades": "Classes 6-10",
    "briefing": "Three stations in the laboratory: a pendulum, a particle chamber and a plant-cell model. Predict, test, then explain.",
    "sources": [
        S(id="openstax-phys", title="College Physics 2e, 16.4 The Simple Pendulum", publisher="OpenStax", url="https://openstax.org/books/college-physics-2e/pages/16-4-the-simple-pendulum", verification="standard reference - check"),
        S(id="ncert-9-1", title="Science (Class 9), Chapter 1 'Matter in Our Surroundings'", publisher="NCERT", url="https://ncert.nic.in/textbook.php?iesc1=1-12", verification="standard reference - check"),
        S(id="ncert-9-5", title="Science (Class 9), 'The Fundamental Unit of Life'", publisher="NCERT", url="https://ncert.nic.in/textbook.php?iesc1=5-12", verification="standard reference - check"),
    ],
    "facts": [
        S(id="period", text="For small swings, a simple pendulum's period depends on its length and on gravity: T = 2 x pi x sqrt(L / g). It does not depend on the mass of the bob.", status="evidence", sources=["openstax-phys"]),
        S(id="pend_model", text="The station solves the pendulum equation step by step with no air resistance, so the swing does not die away.", status="approximate", sources=["openstax-phys"]),
        S(id="particles", text="In solids particles vibrate about fixed places; in liquids they slide past each other; in gases they move freely and fill the container. Heating makes particles move faster.", status="evidence", sources=["ncert-9-1"]),
        S(id="water_points", text="At normal atmospheric pressure ice melts at 0 C and water boils at 100 C.", status="evidence", sources=["ncert-9-1"]),
        S(id="part_model", text="The particle chamber is a simplified model. Particles are not to scale, only a few are shown, and their motion is illustrative.", status="approximate", sources=["ncert-9-1"]),
        S(id="cell", text="A plant cell has a cell wall outside its membrane, a large vacuole, and chloroplasts. The nucleus controls the cell's activities.", status="evidence", sources=["ncert-9-5"]),
        S(id="organelles", text="Chloroplasts carry out photosynthesis. Mitochondria release energy from food. The vacuole stores cell sap and helps keep the cell firm.", status="evidence", sources=["ncert-9-5"]),
        S(id="cell_model", text="The cell model is schematic: organelles are not to scale and the colours are conventional.", status="approximate", sources=["ncert-9-5"]),
    ],
    "missions": [
        S(id="lab_pendulum", title="Physics: What Sets the Swing?", objective="Change the length, then the mass, and find out which one changes the pendulum's period.",
          prompt="Which change altered the time for one swing, length or mass? Use your readings.",
          ideas=[I("length", "a longer pendulum swings more slowly", r"length", r"longer", r"shorter"), I("mass", "mass makes no difference", r"mass .*(not|no|same|does ?n.?t)", r"(not|no|same).* mass", r"heavier.*same", r"mass.*(irrelevant|unchanged)"), I("data", "uses the measured times", r"\d", r"second", r"reading", r"measur", r"time", r"period")],
          required=2, required_visits=["pendulum:length", "pendulum:mass", "pendulum:record"], fact_ids=["period", "pend_model"],
          misconceptions=[S(id="heavy_fast", patterns=[r"heav(y|ier).*(fast|quick|slow)", r"mass.*(makes|made) it (faster|slower)"], response="Check your table: you changed the mass and the period stayed the same. What did change it?")],
          follow_ups={"mass": "What happened to the period when you changed only the mass?", "length": "What happened when you made the string longer?", "data": "Which two readings support your answer?"},
          praise="You changed one thing at a time and used readings to reach the conclusion."),
        S(id="lab_states", title="Chemistry: Particles and Heat", objective="Heat the particle chamber and compare how particles move in ice, water and steam.",
          prompt="Explain how the particles' movement changes from solid to liquid to gas.",
          ideas=[I("solid", "solid: particles vibrate in fixed places", r"vibrat", r"fixed", r"solid", r"ice"), I("liquid", "liquid: particles slide past each other", r"slide", r"flow", r"liquid", r"past each other"), I("gas", "gas: particles move freely and spread out", r"free", r"spread", r"gas", r"steam", r"everywhere", r"fill"), I("heat", "heating makes particles move faster", r"heat", r"faster", r"energy", r"temperature")],
          required=3, required_visits=["state:solid", "state:liquid", "state:gas"], fact_ids=["particles", "water_points", "part_model"],
          misconceptions=[S(id="bigger", patterns=[r"particles? (get|become|grow)s? (bigger|larger)", r"particles expand"], response="Watch one particle closely: it stays the same size. What changes is how fast it moves and how far apart the particles are.")],
          follow_ups={"heat": "What does heating do to the particles' speed?", "solid": "What are the particles doing in the solid?", "gas": "Where do the particles go in the gas?"},
          praise="You explained the states of matter through the motion of particles."),
        S(id="lab_cell", title="Biology: Inside a Plant Cell", objective="Lift out and inspect the parts of the plant cell, then explain what makes it a plant cell.",
          prompt="Which parts show that this is a plant cell, and what does each of them do?",
          ideas=[I("wall", "cell wall supports the cell", r"wall"), I("chloro", "chloroplasts make food by photosynthesis", r"chloroplast", r"photosynth", r"food", r"sunlight"), I("vacuole", "a large vacuole stores sap and keeps the cell firm", r"vacuole", r"sap", r"firm", r"store"), I("nucleus", "the nucleus controls the cell", r"nucleus", r"control")],
          required=3, required_visits=["cell:wall", "cell:membrane", "cell:nucleus", "cell:vacuole", "cell:chloroplast", "cell:mitochondrion"], fact_ids=["cell", "organelles", "cell_model"],
          misconceptions=[S(id="animal_wall", patterns=[r"animal cells? (have|has) (a )?(cell )?wall"], response="Animal cells have a membrane but no cell wall. Which layer here is the outermost, stiff one?")],
          follow_ups={"wall": "What is the stiff outer layer called?", "chloro": "Which part captures sunlight to make food?", "vacuole": "What is the large space in the middle for?"},
          praise="You used the cell's structures to explain how it works."),
    ],
})
OBJECT_PROMPTS["science-lab-stations"] = [
    Q("cell:wall", "You are holding the outer layer. What would happen to the cell without it?", [I("support", "it would lose support and shape", r"support", r"shape", r"burst", r"soft", r"collapse", r"protect")], ["cell"], "Yes: the wall gives support and shape."),
    Q("cell:chloroplast", "These are green. What does that tell you about their job?", [I("photo", "they capture light for photosynthesis", r"light", r"photosynth", r"food", r"sun", r"chlorophyll")], ["organelles"], "Yes: chlorophyll captures light for photosynthesis."),
    Q("cell:nucleus", "Why is this part often compared to a control room?", [I("control", "it controls the cell's activities", r"control", r"dna", r"instruction", r"gene", r"information")], ["cell"], "Right: it holds the cell's instructions."),
    Q("cell:vacuole", "Why is this space so large in a plant cell?", [I("store", "it stores sap and keeps the cell firm", r"store", r"sap", r"water", r"firm", r"pressure", r"stiff")], ["organelles"], "Yes: it stores sap and presses outward to keep the cell firm."),
    Q("cell:mitochondrion", "What does this small part do with food?", [I("energy", "releases energy", r"energy", r"respir", r"atp", r"power")], ["organelles"], "Yes: it releases energy from food."),
    Q("cell:membrane", "How is this layer different from the wall outside it?", [I("thin", "thin and controls what passes", r"thin", r"pass", r"enter", r"control", r"let", r"flexib", r"selective")], ["cell"], "Right: it is thin and controls what enters and leaves."),
]

# Optional site-specific facts that the walkable worlds refer to.
EXTRA_SOURCES: dict[str, list[Source]] = {
    "history-india-indus": [Source(id="wiki-mohenjo", title="Mohenjo-daro (Buddhist stupa on the citadel mound)", publisher="Wikipedia (tertiary; check cited works)", url="https://en.wikipedia.org/wiki/Mohenjo-daro", verification="standard reference - check")],
}
EXTRA_FACTS: dict[str, list[Fact]] = {
    "history-india-indus": [Fact(id="stupa", text="The domed ruin on the citadel mound is a much later Buddhist stupa, built long after the Harappan city was abandoned.", status="evidence", confidence="medium", sources=["wiki-mohenjo"])],
}


def extend(lesson: Lesson) -> Lesson:
    """Return the lesson with its extra missions, facts and object questions (validated again)."""
    d = lesson.model_dump()
    d["missions"] += [m.model_dump() for m in EXTRA_MISSIONS.get(lesson.id, [])]
    d["sources"] += [s.model_dump() for s in EXTRA_SOURCES.get(lesson.id, [])]
    d["facts"] += [f.model_dump() for f in EXTRA_FACTS.get(lesson.id, [])]
    d["object_prompts"] = [p.model_dump() for p in OBJECT_PROMPTS.get(lesson.id, [])]
    return Lesson.model_validate(d)
