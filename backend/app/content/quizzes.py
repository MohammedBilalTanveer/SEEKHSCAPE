"""Reviewed multiple-choice questions. Every question is built only from facts that already exist in the lessons and
names those facts; tests check that they resolve. The answer key lives here and never leaves the server before the
learner answers. English only: no translation has been reviewed yet, so `start` returns English for every language.

Authoring form: the first option is the right one. `_q` moves it, and the quiz service shuffles again for each learner,
so the position carries no information.
"""
from __future__ import annotations

from dataclasses import dataclass, replace

from app.content.catalog import TOPIC_INDEX
from app.content.lessons import LESSONS, MISSION_INDEX
from app.content.schema import Fact, Source

OPTION_IDS = ("a", "b", "c", "d")
#: Fewer reviewed questions than this and the topic offers no quiz (and says so).
MIN_QUESTIONS = 3
LANGUAGES = ("en",)


@dataclass(frozen=True)
class Question:
    id: str
    topic_id: str
    lesson_id: str
    text: str
    options: dict[str, str]
    key: str
    explanation: str
    hint: str
    fact_ids: tuple[str, ...]
    object_id: str | None = None

    @property
    def facts(self) -> list[Fact]:
        by_id = {f.id: f for f in LESSONS[self.lesson_id].facts}
        return [by_id[i] for i in self.fact_ids]

    @property
    def sources(self) -> list[Source]:
        wanted = {s for f in self.facts for s in f.sources}
        return [s for s in LESSONS[self.lesson_id].sources if s.id in wanted]

    @property
    def grades(self) -> str:
        return LESSONS[self.lesson_id].grades


def _q(slug: str, text: str, options: list[str], explanation: str, hint: str, facts: str, obj: str | None = None) -> Question:
    """`options[0]` is right; `_topic` places it."""
    return Question(slug, "", "", text, dict(zip(OPTION_IDS, options, strict=True)), "a", explanation, hint, tuple(facts.split()), obj)


def _topic(topic_id: str, lesson_id: str, *questions: Question) -> tuple[Question, ...]:
    out = []
    for n, q in enumerate(questions):
        right, *wrong = q.options.values()
        at = n % 4
        texts = [*wrong[:at], right, *wrong[at:]]
        out.append(replace(q, id=f"{topic_id}.{q.id}", topic_id=topic_id, lesson_id=lesson_id,
                           options=dict(zip(OPTION_IDS, texts, strict=True)), key=OPTION_IDS[at]))
    return tuple(out)


_SCIENCE = (
    # The simple lab has no lesson of its own: its questions use the electricity facts of the Circuit Workshop lesson.
    _topic(
        "science.electricity", "science-circuit-workshop",
        _q("one-path", "The bulb and the switch in your lab form one single loop with the battery. What do you know about the current in that loop?",
           ["It is the same through each part", "It is larger in the bulb than in the switch", "It is used up before it reaches the switch", "It flows only in the battery"],
           "In series the components share one path, so the same current flows through each of them.", "How many different paths can the current take in one loop?", "series"),
        _q("voltage", "The resistance of a resistor stays the same and you double the voltage across it. What happens to the current?",
           ["It doubles", "It halves", "It stays the same", "It stops flowing"],
           "Current is directly proportional to the voltage at constant temperature (V = I x R), so doubling one doubles the other.", "Use V = I x R and keep R fixed.", "ohm"),
        _q("shared", "Two bulbs are connected one after the other to one battery. What happens to the battery's voltage?",
           ["The bulbs share it", "Each bulb gets all of it", "Only the first bulb gets any", "It disappears in the wires"],
           "In series the components share one path, and the battery's voltage is shared between them.", "Both bulbs sit on the same single path.", "series"),
        _q("branches", "Two bulbs are on separate branches, and each branch is connected across the battery. How much voltage does each branch get?",
           ["The full voltage", "Half of the voltage", "None, unless the other is off", "A share that depends on its position"],
           "In parallel each branch is connected across the battery, so each gets the full voltage.", "Each branch touches both ends of the battery.", "parallel"),
        _q("protect", "Which part protects a circuit by breaking it when the current is too large?",
           ["A fuse", "A voltmeter", "A battery", "An ammeter"],
           "A fuse melts and breaks the circuit when the current is too large.", "It works by melting.", "fuse"),
    ),
    _topic(
        "science.circuit_workshop", "science-circuit-workshop",
        _q("ohm", "What does Ohm's law say about a resistor at constant temperature?",
           ["Current is proportional to voltage", "Current is proportional to time", "Voltage never changes the current", "Resistance grows with the current"],
           "For a resistor at constant temperature the current is directly proportional to the voltage across it: V = I x R.", "Think of V = I x R.", "ohm"),
        _q("ohm-resist", "You keep the same voltage but choose a resistor with twice the resistance. What happens to the current?",
           ["It halves", "It doubles", "It stays the same", "It becomes four times as large"],
           "From V = I x R: with the same voltage, twice the resistance means half the current.", "The product I x R has to stay the same.", "ohm"),
        _q("series", "Two bulbs are in series. Is the current used up by the first one?",
           ["No, the same current flows through both", "Yes, the second bulb gets none", "Yes, the second bulb gets half of it", "No, the second bulb gets more of it"],
           "Components in series share one path, so the same current flows through each and the battery's voltage is shared.", "There is only one path in series.", "series"),
        _q("parallel", "Why does each branch of a parallel circuit get the full voltage?",
           ["Each is connected across the battery", "Each has its own battery", "The branches share one path", "The current is the same everywhere"],
           "In parallel each branch is connected directly across the battery and gets the full voltage.", "Where do the two ends of a branch go?", "parallel"),
        _q("ammeter", "How do you connect an ammeter to measure the current through a bulb?",
           ["In series with the bulb", "In parallel with the bulb", "Across the battery", "Anywhere outside the loop"],
           "An ammeter is connected in series.", "The same current has to pass through the meter too.", "ammeter"),
        _q("voltmeter", "How do you connect a voltmeter to measure the voltage across a bulb?",
           ["In parallel across the bulb", "In series with the bulb", "In place of the bulb", "Between the fuse and the switch"],
           "A voltmeter is connected in parallel across the component.", "It compares the two ends of the component.", "ammeter"),
        _q("fuse", "What does a fuse do when the current is too large?",
           ["It melts and breaks the circuit", "It makes the battery stronger", "It stores the extra current", "It turns the current around"],
           "A fuse melts and breaks the circuit when the current is too large, which protects the circuit.", "Protecting means stopping the current.", "fuse"),
    ),
    _topic(
        "science.pendulum", "science-lab-stations",
        _q("depends", "For small swings, what does the period of a simple pendulum depend on?",
           ["Its length and gravity", "Its mass and colour", "Its mass and length", "Only the mass of its bob"],
           "For small swings the period depends on the length and on gravity: T = 2 x pi x sqrt(L / g).", "Look at the letters under the square root.", "period"),
        _q("mass", "You make the bob heavier and change nothing else. What happens to the period?",
           ["It stays the same", "It gets longer", "It gets shorter", "The pendulum stops"],
           "The period does not depend on the mass of the bob.", "Compare two readings where only the mass changed.", "period"),
        _q("longer", "You make the string longer. What happens to the time for one swing?",
           ["It gets longer", "It gets shorter", "It stays the same", "It depends on the bob's mass"],
           "In T = 2 x pi x sqrt(L / g) a larger length L gives a longer period.", "Follow L through the formula.", "period"),
        _q("four", "You make the pendulum four times as long. By how much does the period change?",
           ["It doubles", "It becomes four times as long", "It halves", "It does not change"],
           "The period goes with the square root of the length: the square root of four is two, so the period doubles.", "Length is inside a square root.", "period"),
        _q("air", "Why does the pendulum in this station never slow to a stop?",
           ["The model has no air resistance", "The bob has a motor", "The string is made of metal", "The bob is very heavy"],
           "The station solves the pendulum equation with no air resistance, so the swing does not die away.", "Something that slows real swings is left out of the model.", "pend_model"),
    ),
    _topic(
        "science.particles", "science-lab-stations",
        _q("solid", "How do particles move in a solid?",
           ["They vibrate about fixed places", "They slide past each other", "They move freely everywhere", "They do not move at all"],
           "In solids particles vibrate about fixed places.", "Watch one particle in the ice: does it leave its place?", "particles", "chemistry"),
        _q("liquid", "How do particles move in a liquid?",
           ["They slide past each other", "They stay fixed and vibrate", "They stop completely", "They fly freely and fill the chamber"],
           "In liquids particles slide past each other.", "A liquid can flow.", "particles", "chemistry"),
        _q("gas", "Which of these fills its whole container?",
           ["A gas", "A solid", "A liquid", "Both a solid and a liquid"],
           "In gases the particles move freely and fill the container.", "Which particles are free to go anywhere?", "particles", "chemistry"),
        _q("heat", "What does heating do to the particles?",
           ["It makes them move faster", "It makes them grow larger", "It makes them move more slowly", "It changes their colour"],
           "Heating makes particles move faster.", "Watch their movement while the temperature rises.", "particles", "chemistry"),
        _q("melt", "At normal atmospheric pressure, at what temperature does ice melt?",
           ["0 C", "10 C", "50 C", "100 C"],
           "At normal atmospheric pressure ice melts at 0 C.", "It is the zero of the Celsius scale.", "water_points", "chemistry"),
        _q("boil", "At normal atmospheric pressure, at what temperature does water boil?",
           ["100 C", "0 C", "37 C", "200 C"],
           "At normal atmospheric pressure water boils at 100 C.", "It is far above the melting point of ice.", "water_points", "chemistry"),
        _q("model", "Which statement about the particle chamber is true?",
           ["It is a simplified model, not to scale", "It shows every particle in the water", "It shows the true size of particles", "It is a film of real particles"],
           "The chamber is a simplified model: particles are not to scale and only a few are shown.", "Could you see real water particles this way?", "part_model", "chemistry"),
    ),
    _topic(
        "science.plant_cell", "science-lab-stations",
        _q("nucleus", "Which part controls the activities of the cell?",
           ["Nucleus", "Cell wall", "Vacuole", "Chloroplast"],
           "The nucleus controls the cell's activities.", "It is often compared to a control room.", "cell", "cell:nucleus"),
        _q("chloroplast", "Where does photosynthesis take place?",
           ["In the chloroplasts", "In the nucleus", "In the mitochondria", "In the vacuole"],
           "Chloroplasts carry out photosynthesis.", "Look for the green parts.", "organelles", "cell:chloroplast"),
        _q("mitochondria", "What do mitochondria do?",
           ["Release energy from food", "Carry out photosynthesis", "Store cell sap", "Form the outer wall"],
           "Mitochondria release energy from food.", "Think about what a cell needs to keep working.", "organelles", "cell:mitochondrion"),
        _q("vacuole", "What helps to keep the plant cell firm and stores cell sap?",
           ["The vacuole", "The nucleus", "A mitochondrion", "A chloroplast"],
           "The vacuole stores cell sap and helps keep the cell firm.", "It is the large space in the cell.", "organelles", "cell:vacuole"),
        _q("wall", "Where is the cell wall of a plant cell?",
           ["Outside the membrane", "Inside the nucleus", "Around each chloroplast", "In the middle of the vacuole"],
           "A plant cell has a cell wall outside its membrane.", "Start from the outside of the model and work inwards.", "cell", "cell:wall"),
        _q("model", "What should you remember about the colours and sizes in this cell model?",
           ["The colours are conventional and sizes are not to scale", "The colours and sizes are exact",
            "Only the sizes are exact, not the colours", "They were measured from one real plant cell"],
           "The model is schematic: organelles are not to scale and the colours are conventional.", "It is made to be easy to read.", "cell_model"),
    ),
)

_HISTORY = (
    _topic(
        "history.india.mohenjo_daro", "history-india-indus",
        _q("grid", "How were the streets of Harappan cities laid out?",
           ["On a grid-like plan of straight streets", "In circles around a lake", "In a spiral around one palace", "Without any plan at all"],
           "Cities were laid out on a grid-like plan of straight streets, with houses built of baked brick.", "Look along the main street and at the corners.", "grid", "street"),
        _q("drains", "What ran along the main streets and was connected to bathrooms in houses?",
           ["Covered drains", "Stone aqueducts", "Iron pipes", "Open canals for boats"],
           "Covered drains ran along the main streets, and bathrooms in houses were connected to them.", "Look down at the edge of the street.", "drains", "drain"),
        _q("wells", "Where did many households get their water?",
           ["From their own wells", "From a glacier", "From iron tanks", "From a tower in the citadel"],
           "Many houses had their own wells and bathing areas.", "It is close to home and goes down into the ground.", "wells", "well"),
        _q("bath", "What made the Great Bath watertight?",
           ["Gypsum plaster and bitumen", "Glass tiles and lead", "Cement and steel", "Clay and straw only"],
           "The Great Bath was made watertight with gypsum plaster and a thick layer of bitumen.", "One of the materials is a kind of natural tar.", "bath", "bath"),
        _q("bath-use", "What can we say about the purpose of the Great Bath?",
           ["Ritual bathing is an interpretation, with no written record", "A royal inscription explains it was for swimming",
            "A written record proves that it stored grain", "It is known to have been a fish market"],
           "Most scholars think it was used for special ritual bathing, but no written record tells us its purpose.", "What kind of evidence do we have, and what is missing?", "bath_use", "bath"),
        _q("script", "What is true of the Indus script today?",
           ["It has not been deciphered", "It has been fully read", "It is the same as Brahmi", "It was found only in Egypt"],
           "The Indus script has not been deciphered, so we cannot yet read Harappan writing.", "Ask yourself how much of it anyone can read.", "script", "seal"),
        _q("citadel", "On which side of Mohenjo-daro is the raised citadel area?",
           ["West", "East", "North", "South"],
           "Mohenjo-daro has a raised citadel area in the west and a larger lower town to the east.", "The lower town is on the opposite side.", "citadel", "citadel"),
        _q("granary", "Why is the name 'Great Granary' debated?",
           ["There is no clear evidence it stored grain", "It was found full of wheat", "It lies in another country's city", "Its inscription says 'palace'"],
           "Mortimer Wheeler gave it that name, but there is no clear evidence that the building stored grain.", "A name is not evidence. What would you want to find inside?", "granary", "granary"),
        _q("weights", "What do weights made to standard sizes suggest?",
           ["Regulated exchange and trade", "That money was printed on paper", "That weighing was forbidden", "That they were cooking pots"],
           "Cubical chert weights were made to standard sizes, which suggests regulated exchange and trade.", "Why would a buyer and a seller both want the same weights?", "weights", "weights"),
    ),
    _topic(
        "history.india.dholavira", "history-india-dholavira",
        _q("place", "Where is Dholavira?",
           ["In Kachchh, Gujarat", "In Punjab, by the Ravi", "In the Thar, Rajasthan", "In Sindh, by the Indus"],
           "Dholavira lies in Kachchh, Gujarat.", "Both streams beside it flow only for part of the year.", "setting"),
        _q("streams", "What lies to the north and south of the city?",
           ["Two seasonal streams", "Two snow mountains", "Two sea harbours", "Two wide rivers that never dry up"],
           "It lies between two seasonal streams: the Mansar to the north and the Manhar to the south.", "They flow only for part of the year.", "setting", "stream"),
        _q("stone", "What are the surviving buildings of Dholavira made of?",
           ["Stone", "Wood", "Glazed tiles", "Iron"],
           "Unlike brick-built Mohenjo-daro and Harappa, Dholavira's surviving buildings are made of stone.", "It differs from brick-built Mohenjo-daro.", "stone", "castle"),
        _q("dams", "What did the check dams do?",
           ["Diverted rainwater towards the reservoirs", "Kept ships out of the harbour", "Made the streams salty", "Carried carts over the streams"],
           "Check dams on the seasonal streams diverted rainwater towards the city's reservoirs.", "Follow the water from the stream.", "dams", "dam"),
        _q("reservoirs", "How many reservoirs were built at Dholavira?",
           ["Sixteen or more", "Exactly one", "Two", "None: the city used only wells"],
           "Sixteen or more reservoirs were built.", "There were many of them.", "reservoirs", "reservoir"),
        _q("ground", "What was the large open ground used for?",
           ["Its function is debated", "It was certainly a market", "It was certainly a farm", "Inscriptions call it a school"],
           "It has been interpreted as a ceremonial ground, stadium or market; its function is debated.", "Several ideas have been proposed.", "ground", "ground"),
        _q("sign", "Why can nobody say what the 'signboard' means?",
           ["The Indus script is undeciphered", "The signs were all erased", "It was written in a secret code by traders", "It has only pictures of animals"],
           "The board has ten large Indus signs, but the script is undeciphered; even 'signboard' is an interpretation.", "Think about the writing itself.", "signboard"),
    ),
    _topic(
        "history.india.sanchi", "history-india-sanchi",
        _q("ashoka", "What was the first stupa at Sanchi made of?",
           ["Brick", "Marble", "Wood", "Iron"],
           "The first stupa was a brick dome built under the Mauryan emperor Ashoka in the 3rd century BCE.", "The stone casing came later.", "ashoka_phase", "anda"),
        _q("ruler", "Under which ruler was the first stupa built?",
           ["Ashoka", "Akbar", "Khufu", "Harsha"],
           "The first stupa was built under the Mauryan emperor Ashoka.", "He was a Mauryan emperor.", "ashoka_phase", "anda"),
        _q("shunga", "What happened to the stupa in the Shunga period?",
           ["It was nearly doubled and cased in stone", "It was moved to another hill", "It was cut down to half its size", "It was rebuilt in wood"],
           "In the 2nd century BCE the stupa was nearly doubled in size and cased in stone.", "Compare the two dome outlines.", "shunga_phase", "anda"),
        _q("toranas", "What are the toranas?",
           ["Carved stone gateways", "Stone umbrellas", "Underground rooms", "Iron bells"],
           "Four carved stone gateways (toranas) were added in the Satavahana period.", "You pass through one to enter.", "toranas", "torana-south"),
        _q("harmika", "Which part is the square railing on top of the dome?",
           ["Harmika", "Medhi", "Vedika", "Torana"],
           "The harmika is the square railing on top of the dome, around a shaft with three stacked umbrellas.", "Look at the very top, around the shaft.", "parts", "harmika"),
        _q("pillar", "What remains in place of the Ashokan pillar?",
           ["Only its lower stump", "The whole pillar", "Only its lion capital", "Nothing at all"],
           "Only its lower stump remains in place; its lion capital is in the site museum.", "Look to the right of the south gateway.", "pillar", "pillar"),
        _q("gifts", "What do the inscriptions about gifts from many donors suggest?",
           ["Communities supported the monument as well as rulers", "One king paid for everything", "The stupa was a shop", "No one ever visited it"],
           "Inscriptions record gifts from many donors, which is evidence that communities as well as rulers supported it.", "Count who gave, not how much.", "inscriptions"),
    ),
)

_EGYPT = (
    _topic(
        "history.egypt.giza", "history-ancient-egypt",
        _q("khufu", "For which pharaoh was the Great Pyramid built?",
           ["Khufu", "Khafre", "Menkaure", "Tutankhamun"],
           "The Great Pyramid was built for the pharaoh Khufu in Egypt's Fourth Dynasty.", "His name also appears in work-gang marks inside it.", "khufu", "great"),
        _q("height", "About how tall was the Great Pyramid originally?",
           ["146 m", "46 m", "230 m", "500 m"],
           "It was originally about 146 m tall and is about 139 m today.", "It was a little taller than the 139 m it measures today.", "size", "great"),
        _q("menkaure", "What is true of Menkaure's pyramid?",
           ["It is much smaller than the other two", "It is the tallest on the plateau", "It was built for Khufu", "It is made of mud"],
           "Three large pyramids stand at Giza; Menkaure's is much smaller.", "Compare the three from the same spot.", "giza_group", "menkaure"),
        _q("sphinx", "Which way does the Great Sphinx face?",
           ["East", "West", "North", "South"],
           "The Great Sphinx faces east.", "It looks towards the sunrise.", "sphinx_facts", "sphinx"),
        _q("carved", "How was the Great Sphinx made?",
           ["Carved from the bedrock", "Built of baked bricks", "Cast in bronze", "Assembled from granite blocks from Aswan"],
           "The Great Sphinx is about 73 m long and about 20 m high, carved from the bedrock.", "Look at the rock around it.", "sphinx_facts", "sphinx"),
        _q("workers", "What does evidence from the workers' town and cemetery suggest?",
           ["Organised, well-fed crews rather than slaves", "That nobody lived near Giza", "That slaves did all of the work", "That only soldiers lived there"],
           "Excavations found a workers' town and cemetery; the evidence suggests organised, well-fed work crews rather than slaves.", "How were the people cared for?", "workers", "workers"),
        _q("merer", "What do the papyri of Wadi al-Jarf, including the 'Diary of Merer', record?",
           ["Boats carrying limestone from Tura to Giza", "Recipes for royal feasts", "A map of the stars", "Wars against other kings"],
           "The papyri record boats carrying limestone from the Tura quarries to Giza late in Khufu's reign.", "The stone came by water.", "merer"),
        _q("khafre", "What can still be seen near the top of Khafre's pyramid?",
           ["Part of its casing", "Its golden capstone", "A wooden temple", "A granite statue"],
           "Khafre's pyramid still keeps part of its casing near the top.", "Compare the surface near the top with the rest.", "khafre_casing", "khafre"),
    ),
    _topic(
        "history.egypt.great_pyramid", "history-ancient-egypt",
        _q("entrance", "On which face of the pyramid is the original entrance?",
           ["North", "South", "East", "West"],
           "The original entrance is on the north face, about 17-18 m above the base.", "It is on the same face where a 9 m corridor was confirmed in 2023.", "entrance nfcorridor", "entrance"),
        _q("subterranean", "Where does the Descending Passage end?",
           ["In an unfinished chamber cut into bedrock", "In the King's Chamber", "In the Grand Gallery", "At the Nile"],
           "It ends in an unfinished chamber cut into the bedrock about 27 m below the pyramid's base.", "It goes down, below the base.", "subterranean", "subterranean"),
        _q("queens", "What do Egyptologists think about the 'Queen's Chamber'?",
           ["The name is later, and no queen was buried there", "A queen's mummy was found there", "It was Khufu's kitchen", "It was built by Caliph al-Ma'mun"],
           "The name was given later. Egyptologists do not think a queen was buried there.", "Names can be added long after a building.", "queens_name", "queens"),
        _q("gallery", "What is special about the roof of the Grand Gallery?",
           ["It is corbelled, stepping inward in layers", "It is a flat glass roof", "It is made of wood", "It is open to the sky"],
           "The Grand Gallery has a corbelled roof that steps inward in seven layers.", "Look up and follow the layers.", "gallery", "gallery"),
        _q("kings", "Of which stone is the King's Chamber built?",
           ["Granite", "Sandstone", "Marble", "Limestone"],
           "The King's Chamber is the only room built of granite.", "Its broken sarcophagus is of the same stone.", "kings", "kings"),
        _q("coffer", "What does the King's Chamber hold?",
           ["A broken granite sarcophagus", "A wooden throne", "A painted map", "A lion statue"],
           "The King's Chamber holds a broken granite sarcophagus (stone coffer).", "It is a container made of stone.", "kings", "kings"),
        _q("void", "How was the large void above the Grand Gallery detected in 2017?",
           ["By imaging with cosmic-ray muons", "By a robot that walked into it", "By digging a new tunnel", "By a satellite photograph"],
           "Muon imaging, using cosmic-ray particles, detected a large void. Nobody has entered it.", "Nobody has been inside: the method works from a distance.", "bigvoid", "gallery"),
        _q("plugs", "What still sits at the lower end of the Ascending Passage?",
           ["Three granite plugging blocks", "A wooden door", "A guard statue", "A pool of water"],
           "Three granite plugging blocks still sit at its lower end.", "They were put there to close the way up.", "ascending", "ascending"),
    ),
    _topic(
        "history.egypt.nile", "history-ancient-egypt",
        _q("kemet", "What did the Egyptian name 'Kemet' mean?",
           ["The black land", "The red desert", "The long river", "The white wall"],
           "Egyptians called the fertile valley 'Kemet', the black land, after the dark silt.", "Think of the colour of the silt.", "kemet"),
        _q("silt", "What did the Nile's flood leave behind in the valley?",
           ["Dark silt", "White sand", "Salt", "Granite blocks"],
           "The Nile's flood left dark silt behind, and the fertile valley was named after it.", "It is the reason for the name Kemet.", "kemet"),
        _q("akhet", "Which season was the time of the flood?",
           ["Akhet", "Peret", "Shemu", "Kemet"],
           "Akhet was the flood, Peret the growing season and Shemu the harvest.", "It came before the season of growing.", "seasons"),
        _q("peret", "What happened in the season called Peret?",
           ["Crops were growing", "The river flooded", "The harvest was brought in", "Snow covered the valley"],
           "Peret was the growing season.", "It came after the flood.", "seasons"),
        _q("shemu", "Which season was the harvest?",
           ["Shemu", "Akhet", "Peret", "Tura"],
           "Shemu was the harvest.", "It is the last of the three seasons.", "seasons"),
        _q("boats", "How did limestone travel from the Tura quarries to Giza late in Khufu's reign?",
           ["By boat", "By camel", "By railway", "By cart over a mountain"],
           "Papyri including the 'Diary of Merer' record boats carrying limestone from Tura to Giza.", "The river was the road.", "merer"),
    ),
    _topic(
        "history.egypt.evidence", "history-ancient-egypt",
        _q("marks", "Which evidence inside the pyramid carries Khufu's name?",
           ["Painted work-gang marks in the relieving chambers", "A letter on paper in the Queen's Chamber", "A gold plate on the capstone", "A carving on the Sphinx"],
           "Painted work-gang marks inside the relieving chambers include Khufu's name.", "Look above the King's Chamber.", "relieving"),
        _q("ramps", "What is still debated about how the blocks were raised?",
           ["Which ramp design was used", "Whether the blocks were heavy", "Whether the pyramid exists", "Whether it has any stone blocks"],
           "Most scholars think ramps were used, but which design was used is still debated.", "Most scholars agree on the general method, not on its details.", "ramps"),
        _q("void", "What do we know about the purpose of the large void found in 2017?",
           ["Nothing certain: it is unknown", "It was a treasure room", "It was a second tomb", "It was a ventilation fan room"],
           "Its exact shape and purpose are unknown and nobody has entered it.", "Detecting a space is not the same as explaining it.", "bigvoid"),
        _q("capstone", "What was the top stone of the Great Pyramid made of?",
           ["It is not known", "Gold", "Red granite", "Copper"],
           "The top stone was already missing in classical times, and what it was made of is not known.", "What can be said about something that is missing?", "capstone"),
        _q("tunnel", "Who dug the lower tunnel that visitors use today?",
           ["Tradition says Caliph al-Ma'mun's men, but it is not proven", "An inscription proves that Khufu's men dug it",
            "It is proven that robots dug it in 1993", "It is certain that Howard Vyse dug it in 1837"],
           "It is traditionally said to have been dug for Caliph al-Ma'mun in the 9th century CE. That is a tradition, not proven.", "Is a tradition the same as proof?", "tunnel"),
        _q("sphinx", "How should we describe the claim that the Sphinx belongs to Khafre?",
           ["The usual attribution, but an interpretation", "A fact written on the Sphinx itself", "Proven by a papyrus", "An idea nobody accepts"],
           "It is usually attributed to Khafre, but this is an interpretation.", "Separate what is carved there from what is concluded.", "sphinx"),
        _q("shafts", "What were the narrow shafts of the Queen's Chamber for?",
           ["It is still debated", "They were drains", "They were proven to be lifts", "They carried cables"],
           "Narrow shafts lead from the Queen's Chamber, and what they were for is still debated.", "Is there agreement among researchers?", "shafts"),
    ),
)

_GEOGRAPHY = (
    _topic(
        "geography.ganga", "geography-explorer",
        _q("source", "From which glacier does the Ganga rise, as the Bhagirathi?",
           ["Gangotri", "Siachen", "Zemu", "Baltoro"],
           "The Ganga rises from the Gangotri glacier (Gaumukh) as the Bhagirathi.", "Its snout is called Gaumukh.", "ganga", "field:gaumukh"),
        _q("devprayag", "Where does the Bhagirathi meet the Alaknanda and become the Ganga?",
           ["Devprayag", "Haridwar", "Varanasi", "Gaumukh"],
           "It becomes the Ganga where it meets the Alaknanda at Devprayag.", "It is the stop after Gaumukh on the field trip.", "ganga", "field:devprayag"),
        _q("plains", "What built the Northern Plains?",
           ["Alluvium laid down by rivers", "Lava from volcanoes", "Wind-blown desert sand", "Coral from the sea"],
           "They are built from alluvium laid down by the Indus, Ganga and Brahmaputra river systems.", "Look at what the rivers carry.", "plains", "field:varanasi"),
        _q("fertile", "How are the soils of the Northern Plains described?",
           ["Very fertile", "Too salty to farm", "Frozen all year", "Made only of sand"],
           "The plains are built of alluvium and are very fertile.", "Think of the farms around Varanasi.", "plains", "field:varanasi"),
        _q("mouth", "Which large river does the Ganga join in Bangladesh?",
           ["Brahmaputra", "Indus", "Godavari", "Narmada"],
           "The Ganga joins the Brahmaputra in Bangladesh and reaches the Bay of Bengal.", "That river also enters India in Arunachal Pradesh.", "ganga_mouth brahmaputra", "field:sundarbans"),
        _q("sundarbans", "Where do the Sundarbans lie?",
           ["In the Ganga's vast delta", "At the Ganga's glacier", "In the Thar Desert", "On the Deccan Plateau"],
           "The Sundarbans lie in the Ganga's vast delta, where it reaches the Bay of Bengal.", "It is at the end of the journey.", "ganga_mouth", "field:sundarbans"),
        _q("length", "About how long is the Ganga?",
           ["2,525 km", "525 km", "1,000 km", "6,650 km"],
           "The Ganga is about 2,525 km long.", "It is shorter than the Nile, which is about 6,650 km.", "ganga nile_amazon"),
    ),
    _topic(
        "geography.monsoon", "geography-explorer",
        _q("share", "About how much of India's annual rainfall does the south-west monsoon bring?",
           ["75%", "10%", "25%", "50%"],
           "The south-west monsoon (June-September) brings about 75% of India's annual rainfall.", "It is most of the year's rain.", "sw_monsoon"),
        _q("kerala", "When is the normal onset of the south-west monsoon over Kerala?",
           ["1 June", "1 January", "1 March", "1 October"],
           "Its normal onset over Kerala is 1 June.", "It is the first day of the south-west monsoon months.", "sw_monsoon"),
        _q("orographic", "What blocks the moist Arabian Sea branch and brings heavy rain to one side?",
           ["The Western Ghats", "The Eastern Ghats", "The Thar Desert", "The Sundarbans"],
           "The Western Ghats block the moist Arabian Sea branch, giving heavy rain on their western side.", "It is the mountain range behind the western coast.", "orographic", "field:ghats"),
        _q("shadow", "What is the Deccan beyond the Western Ghats called because less rain reaches it?",
           ["A rain-shadow area", "A flood plain", "A delta", "A glacier valley"],
           "The Deccan beyond the Ghats lies in a rain-shadow area.", "Think of what a hill does to light behind it.", "orographic", "field:ghats"),
        _q("branches", "Which are the two branches of the monsoon?",
           ["Arabian Sea and Bay of Bengal", "Pacific and Arctic", "Himalayan and Thar", "Red Sea and Caspian Sea"],
           "The monsoon has an Arabian Sea branch and a Bay of Bengal branch.", "One sea is on each side of the peninsula.", "branches"),
        _q("north-east", "Which monsoon is Tamil Nadu's main rainy season?",
           ["The north-east monsoon", "The south-west monsoon", "Neither monsoon", "The Arabian Sea branch"],
           "The north-east monsoon (October-December) is Tamil Nadu's main rainy season.", "It comes late in the year.", "ne_monsoon"),
        _q("ghats", "How do the Western Ghats differ from the Eastern Ghats?",
           ["They are continuous and higher", "They are lower and broken up", "They are made of coral", "They lie in Tibet"],
           "The Western Ghats are continuous and average about 1,000 m; the Eastern Ghats are discontinuous and lower.", "Compare their heights.", "ghats", "field:ghats"),
    ),
    _topic(
        "geography.landforms", "geography-explorer",
        _q("fold", "What kind of mountains are the Himalayas?",
           ["Young fold mountains", "Old volcanoes", "Coral reefs", "Sand dunes"],
           "The Himalayas are young fold mountains, among the highest in the world.", "Think of layers of rock being squeezed.", "himalayas", "field:gaumukh"),
        _q("collision", "How did the Himalayas form?",
           ["The Indian landmass collided with Eurasia", "A volcano erupted in Tibet", "Wind piled up desert sand", "A river laid down alluvium"],
           "They formed when the Indian landmass collided with Eurasia, about 50-55 million years ago.", "Two large pieces of land were involved.", "collision", "field:gaumukh"),
        _q("thar", "Where does the Thar Desert lie?",
           ["North-west of the Aravali hills", "South of the Deccan", "East of the Sundarbans", "On the Coromandel coast"],
           "The Thar (Great Indian) Desert lies north-west of the Aravali hills.", "Think of western Rajasthan.", "thar", "field:thar"),
        _q("rain", "How much rain does western Rajasthan receive in a year?",
           ["Less than 20 cm", "About 100 cm", "About 200 cm", "More than 400 cm"],
           "Western Rajasthan receives less than 20 cm of rain a year.", "It is desert land.", "thar", "field:thar"),
        _q("deccan", "Which ancient land was the Deccan Plateau a part of?",
           ["Gondwana", "Eurasia", "Antarctica alone", "The Himalaya"],
           "The Peninsular (Deccan) Plateau is part of ancient Gondwana land, one of the oldest landmasses.", "It is one of the oldest landmasses.", "deccan", "field:deccan"),
        _q("rocks", "What is the Deccan Plateau made of?",
           ["Old metamorphic and granite rocks", "Coral", "Fresh river mud", "Ice and gravel"],
           "It is made of old metamorphic and granite rocks.", "They are old, hard rocks.", "deccan", "field:deccan"),
    ),
    _topic(
        "geography.globe", "geography-explorer",
        _q("indus", "Into which sea does the Indus flow?",
           ["The Arabian Sea", "The Bay of Bengal", "The Red Sea", "The Caspian Sea"],
           "The Indus flows into the Arabian Sea near Karachi.", "Its mouth is near Karachi.", "indus"),
        _q("brahmaputra", "Where does the Brahmaputra rise, as the Yarlung Tsangpo?",
           ["Tibet", "Kerala", "Rajasthan", "Sri Lanka"],
           "The Brahmaputra rises in Tibet as the Yarlung Tsangpo.", "The Indus rises there too, near Lake Mansarovar.", "brahmaputra"),
        _q("lakshadweep", "What is the origin of the Lakshadweep islands?",
           ["Coral", "Volcanic ash", "River silt", "Blown sand"],
           "The Lakshadweep islands are of coral origin.", "Their origin differs from that of the Andaman and Nicobar Islands.", "islands"),
        _q("andaman", "What are the Andaman and Nicobar Islands?",
           ["Peaks of a submerged mountain chain", "Pieces of river delta", "Desert dunes", "Islands of coral origin"],
           "They are peaks of a submerged mountain chain.", "Most of the land they belong to lies underwater.", "islands"),
        _q("barren", "Which is India's only active volcano?",
           ["Barren Island", "Anaimudi", "Lakshadweep", "Gaumukh"],
           "Barren Island is India's only active volcano.", "It is in the sea, with the Andaman and Nicobar Islands.", "islands"),
        _q("coast", "Which rivers have deltas on the eastern coastal plain?",
           ["Mahanadi, Godavari, Krishna and Kaveri", "Indus, Nile, Amazon and Siang", "Konkan, Malabar, Anaimudi and Thar", "Bhagirathi, Alaknanda, Mansar and Manhar"],
           "The broader eastern coastal plain holds the Mahanadi, Godavari, Krishna and Kaveri deltas.", "Look along the broader coast, not the Konkan and Malabar side.", "coasts"),
    ),
    _topic(
        "geography.terrain", "geography-explorer",
        _q("data", "What is the terrain view built from?",
           ["Elevation data such as SRTM", "Photographs from a balloon", "A painting of India", "Old trade maps"],
           "The terrain view is built from elevation data (SRTM, GMTED2010 and ETOPO1).", "Its raw material is a set of heights.", "terrain_data"),
        _q("exaggerated", "Why does the relief look taller than it really is?",
           ["It is vertically exaggerated to be readable", "The mountains have grown since", "The data are in feet", "The camera is upside down"],
           "The relief is vertically exaggerated so it is readable. It is not survey grade.", "It is a choice made for the viewer.", "terrain_data"),
        _q("order", "Which of the three Himalayan ranges is the highest?",
           ["Himadri", "Himachal", "Shiwaliks", "Aravali"],
           "The Himadri (Greater Himalaya) averages about 6,100 m, far above the Shiwaliks at about 600 m.", "It is also called the Greater Himalaya.", "himalaya_ranges"),
        _q("shiwaliks", "About how high are the Shiwaliks?",
           ["600 m", "60 m", "2,500 m", "6,100 m"],
           "The Shiwaliks are about 600 m.", "They are much lower than the Himadri.", "himalaya_ranges"),
        _q("plains", "Which landform covers more than 7 lakh sq km and is built from alluvium?",
           ["The Northern Plains", "The Deccan Plateau", "The Thar Desert", "The Himadri"],
           "The Northern Plains cover more than 7 lakh sq km and are built from alluvium.", "Rivers built it.", "plains"),
        _q("anaimudi", "Which peak of the Western Ghats is 2,695 m high?",
           ["Anaimudi", "Gaumukh", "Barren Island", "Himachal"],
           "Anaimudi, in the Western Ghats, is 2,695 m high.", "The other three names are not peaks of the Western Ghats.", "ghats"),
    ),
    _topic(
        "geography.continents", "geography-explorer",
        _q("continents", "How many continents are there?",
           ["Seven", "Five", "Six", "Nine"],
           "There are seven continents: Asia, Africa, North America, South America, Antarctica, Europe and Australia.", "Count them on the globe, and do not forget the icy one.", "continents"),
        _q("oceans", "How many oceans are there?",
           ["Five", "Three", "Four", "Seven"],
           "There are five oceans: the Pacific, Atlantic, Indian, Southern and Arctic.", "Remember the ones around both poles.", "oceans"),
        _q("largest", "Which ocean is the largest and deepest?",
           ["Pacific", "Atlantic", "Indian", "Arctic"],
           "The Pacific is the largest and deepest ocean.", "It is not the one named after India, and it is not a polar one.", "oceans"),
        _q("not", "Which of these is not a continent?",
           ["Arctic", "Antarctica", "Australia", "Europe"],
           "The Arctic is one of the five oceans; Antarctica, Australia and Europe are continents.", "One of them is a body of water.", "continents oceans"),
        _q("amazon", "Which of these rivers carries by far the most water?",
           ["Amazon", "Nile", "Indus", "Ganga"],
           "The Amazon carries by far the most water.", "The longest river and the one with the most water need not be the same.", "nile_amazon"),
        _q("debate", "Which is longer, the Nile or the Amazon?",
           ["It is debated", "The Nile, without doubt", "The Amazon, without doubt", "They are exactly equal"],
           "The Nile (about 6,650 km) and the Amazon (about 6,437 km) are the longest rivers; which is longer is debated.", "Do all measurements agree?", "nile_amazon"),
    ),
)

QUIZZES: dict[str, tuple[Question, ...]] = {qs[0].topic_id: qs for qs in (*_SCIENCE, *_HISTORY, *_EGYPT, *_GEOGRAPHY)}

#: The missions of each topic. A MISSION_CHECK prefers questions whose facts the mission's feedback also uses.
#: The Electricity Lab's missions have no facts of their own, so its mission check uses the topic's questions.
TOPIC_MISSIONS: dict[str, tuple[str, ...]] = {
    "science.circuit_workshop": ("circuits_series_parallel", "circuits_ohms_law", "circuits_dimmer", "circuits_short"),
    "science.pendulum": ("lab_pendulum",),
    "science.particles": ("lab_states",),
    "science.plant_cell": ("lab_cell",),
    "history.india.mohenjo_daro": ("indus_plan", "indus_water", "indus_evidence"),
    "history.india.dholavira": ("dholavira_water",),
    "history.india.sanchi": ("sanchi_phases",),
    "history.egypt.giza": ("egypt_giza",),
    "history.egypt.great_pyramid": ("egypt_interior", "egypt_materials"),
    "history.egypt.nile": ("egypt_nile",),
    "history.egypt.evidence": ("egypt_evidence",),
    "geography.ganga": ("geo_field_ganga", "geo_ganga"),
    "geography.monsoon": ("geo_field_monsoon", "geo_monsoon"),
    "geography.landforms": ("geo_field_landforms", "geo_compare"),
    "geography.terrain": ("geo_profile",),
    "geography.continents": ("geo_world",),
}


def questions_for(topic_id: str) -> tuple[Question, ...]:
    topic = TOPIC_INDEX.get(topic_id)
    return QUIZZES.get(topic_id, ()) if topic and topic.status == "available" else ()


def mission_questions(topic_id: str) -> set[str]:
    """Ids of the questions that use a fact of the topic's missions."""
    facts = {(MISSION_INDEX[m][0].id, f) for m in TOPIC_MISSIONS.get(topic_id, ()) for f in MISSION_INDEX[m][1].fact_ids}
    return {q.id for q in questions_for(topic_id) if any((q.lesson_id, f) in facts for f in q.fact_ids)}
