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
                   "closed circuit", "bijli", "science lab", "lab", "the lab",
                   "electrical circuit", "bijli ka circuit", "बिजली", "विद्युत", "परिपथ", "सर्किट", "विद्युत परिपथ", "ವಿದ್ಯುತ್", "ಸರ್ಕ್ಯೂಟ್", "ಸರ್ಕಿಟ್", "ವಿದ್ಯುಚ್ಛಕ್ತಿ", "மின்சுற்று", "மின்சார", "சர்க்யூட்", "மின்சாரம்", "విద్యుత్", "విద్యుత్తు", "సర్క్యూట్", "కరెంట్"),
          related=("science.circuit_workshop",), spoken="the Electricity Lab"),
    Topic("science.circuit_workshop", "Circuit Workshop", "science", "circuit-workshop", "/science/circuit-workshop",
          "The Circuit Workshop has LEDs, resistors, series and parallel bulbs, meters, a dimmer and a fuse.",
          lesson_id="science-circuit-workshop", world_id=None,
          aliases=("circuit workshop", "workshop", "ohm's law", "ohms law", "series and parallel", "series circuit", "parallel circuit", "led", "resistor", "resistors", "fuse", "dimmer",
                   "सर्किट वर्कशॉप", "ओम का नियम", "श्रेणी और समांतर", "ಸರ್ಕ್ಯೂಟ್ ವರ್ಕ್‌ಶಾಪ್", "ಓಮ್‌ನ ನಿಯಮ", "ಓಮ್ ನಿಯಮ", "சர்க்யூட் பட்டறை", "ஓம் விதி", "సర్క్యూట్ వర్క్‌షాప్", "ఓమ్ నియమ"), spoken="the Circuit Workshop"),
    Topic("science.pendulum", "Physics station: the pendulum", "science", "physics", "/science/electricity?station=physics",
          "At the physics station you change a pendulum's length and mass and time its swing.",
          lesson_id="science-lab-stations", world_id="science-lab", start_waypoint="physics",
          aliases=("pendulum", "physics station", "simple pendulum", "time period", "swing",
                   "lolak", "लोलक", "पेंडुलम", "ಲೋಲಕ", "ಪೆಂಡುಲಮ್", "ஊசல்", "ஊசலை", "ஊசலி", "பெண்டுலம்", "లోలక", "పెండ్యులం"), spoken="the pendulum station"),
    Topic("science.particles", "Chemistry station: particles and heat", "science", "chemistry", "/science/electricity?station=chemistry",
          "At the chemistry station you heat a particle chamber and watch ice, water and steam.",
          lesson_id="science-lab-stations", world_id="science-lab", start_waypoint="chemistry",
          aliases=("particle chamber", "particles", "states of matter", "solid liquid gas", "chemistry station", "ice water steam", "melting", "boiling",
                   "padarth ki avastha", "पदार्थ की अवस्था", "पदार्थ की अवस्थाएं", "ठोस द्रव गैस", "कण", "कणों", "ವಸ್ತುವಿನ ಸ್ಥಿತಿ", "ಕಣಗಳ", "ಘನ ದ್ರವ ಅನಿಲ", "பருப்பொருளின் நிலை", "துகள்", "திட திரவ வாயு", "పదార్థ స్థితి", "పదార్థాల స్థితి", "కణాల", "ఘన ద్రవ వాయు"), spoken="the particle chamber"),
    Topic("science.plant_cell", "Biology station: inside a plant cell", "science", "biology", "/science/electricity?station=biology",
          "At the biology station you take apart a plant cell model and inspect its parts.",
          lesson_id="science-lab-stations", world_id="science-lab", start_waypoint="biology",
          aliases=("plant cell", "cell", "biology station", "chloroplast", "chloroplasts", "organelles", "vacuole", "cell wall",
                   "photosynthesis", "paudhe ki koshika", "padap koshika", "पादप कोशिका", "पौधे की कोशिका", "पौधों की कोशिका", "कोशिका", "प्रकाश संश्लेषण", "ಸಸ್ಯ ಕೋಶ", "ಸಸ್ಯಕೋಶ", "ದ್ಯುತಿಸಂಶ್ಲೇಷಣೆ", "தாவர செல்", "தாவர உயிரணு", "தாவரச் செல்", "ஒளிச்சேர்க்கை", "మొక్క కణ", "వృక్ష కణ", "కిరణజన్య"), spoken="the plant cell station"),
    Topic("science.optics", "Optics and magnetism", "science", "physics", "/science", "Optics and magnetism stations are not built yet.",
          status="coming_soon", aliases=("optics", "magnetism", "magnet", "magnets", "lens", "lenses", "mirror",
                   "चुंबक", "ಕಾಂತ", "காந்த", "అయస్కాంత"), closest="science.pendulum"),
    Topic("science.breadboard", "Breadboard Builder", "science", "breadboard", "/science", "The breadboard builder is not built yet.",
          status="coming_soon", aliases=("breadboard",), closest="science.circuit_workshop"),
    # ------------------------------------------------------------------ Indian history
    Topic("history.india.mohenjo_daro", "Mohenjo-daro", "history", "india", "/history/india?site=mohenjo-daro",
          "Mohenjo-daro was a planned city of the Indus (Harappan) civilisation, with brick houses, covered drains and the Great Bath, about 4,500 years ago.",
          lesson_id="history-india-indus", world_id="mohenjo-daro", tour_id="mohenjo_daro_intro", start_waypoint="street",
          aliases=("mohenjo-daro", "mohenjo daro", "mohenjodaro", "mohanjo daro", "mohenjo", "mohen jo daro", "moen jo daro", "mohanjodaro",
                   "मोहनजोदड़ो", "great bath", "harappan city",
                   "मोहनजो दड़ो", "मोहेंजोदड़ो", "मोहेनजोदड़ो", "महान स्नानागार", "ಮೊಹೆಂಜೊದಾರೊ", "ಮೊಹೆಂಜೋದಾರೋ", "ಮೊಹೆಂಜೊ ದಾರೊ", "ಮೊಹೆಂಜೋ ದಾರೋ", "ಮೊಹೆಂಜೊದಾರೋ", "ಮೊಹೆಂಜೋದಾರೊ", "மொஹெஞ்சோதாரோ", "மொகஞ்சதாரோ", "மொஹெஞ்சதாரோ", "மொகெஞ்சொதாரோ", "மொகஞ்சோதாரோ", "మొహెంజోదారో", "మొహంజోదారో", "మొహెంజొదారో", "మొహెంజో దారో"),
          related=("history.india.dholavira",)),
    Topic("history.india.dholavira", "Dholavira", "history", "india", "/history/india?site=dholavira",
          "Dholavira is a Harappan city in Kachchh, Gujarat, built of stone and known for its reservoirs and water management.",
          lesson_id="history-india-dholavira", world_id="dholavira", tour_id="dholavira_intro", start_waypoint="ground",
          aliases=("dholavira", "dhola veera", "dholaveera", "धोलावीरा", "kutch", "kachchh",
                   "धोलाविरा", "ಧೋಲಾವೀರ", "ಧೋಲಾವಿರಾ", "ಧೋಳಾವೀರ", "தோலாவிரா", "தோலவிரா", "ధోలావీర", "ధోలవీర")),
    Topic("history.india.sanchi", "Sanchi stupa", "history", "india", "/history/india?site=sanchi",
          "The Great Stupa at Sanchi was begun in brick under Ashoka and later enlarged in stone, with four carved gateways.",
          lesson_id="history-india-sanchi", world_id="sanchi", tour_id="sanchi_intro", start_waypoint="approach",
          aliases=("sanchi", "sanchi stupa", "great stupa", "stupa", "साँची", "सांची", "ashoka", "ashokan pillar",
                   "स्तूप", "सांची स्तूप", "ಸಾಂಚಿ", "ಸ್ತೂಪ", "சாஞ்சி", "ஸ்தூப", "சாஞ்சி ஸ்தூபி", "సాంచి", "సాంచీ", "స్తూప"), spoken="the Great Stupa at Sanchi"),
    Topic("history.india.later", "Later periods of Indian history", "history", "india", "/history",
          "Later periods such as the Mauryas, Guptas, Cholas and Mughals are not built as worlds yet.",
          status="coming_soon", aliases=("maurya", "mauryas", "mauryan", "gupta", "guptas", "chola", "cholas", "mughal", "mughals", "vijayanagara", "delhi sultanate",
                   "मुगल", "गुप्त वंश", "मौर्य", "ಮೊಘಲ", "ಮೌರ್ಯ", "முகலாய", "மௌரிய", "మొఘల", "మౌర్య"),
          closest="history.india.sanchi"),
    # ------------------------------------------------------------------ Ancient Egypt
    Topic("history.egypt.giza", "Giza Plateau", "history", "egypt", "/history/ancient-egypt",
          "The Giza Plateau holds the pyramids of Khufu, Khafre and Menkaure and the Great Sphinx, built in Egypt's Old Kingdom.",
          lesson_id="history-ancient-egypt", world_id="giza", tour_id="giza_intro", start_waypoint="start",
          aliases=("giza", "giza plateau", "pyramids", "pyramid", "egypt", "ancient egypt", "sphinx", "great sphinx", "khafre", "menkaure", "khufu", "misr",
                   "गीज़ा", "पिरामिड", "पिरामिडों", "मिस्र", "स्फिंक्स", "ಗಿಜಾ", "ಗೀಜಾ", "ಪಿರಮಿಡ್", "ಪಿರಮಿಡ್ಡ", "ಈಜಿಪ್ಟ್", "ಸ್ಫಿಂಕ್ಸ್", "கிசா", "கீசா", "பிரமிட", "எகிப்து", "எகிப்த", "ஸ்பிங்க்ஸ்", "ஸ்பிங்க்ஸை", "గిజా", "గీజా", "పిరమిడ్", "పిరమిడ్లు", "ఈజిప్ట్", "ఈజిప్టు", "స్ఫింక్స్"), spoken="the Giza Plateau"),
    Topic("history.egypt.great_pyramid", "Inside the Great Pyramid", "history", "egypt", "/history/ancient-egypt?place=interior",
          "Inside the Great Pyramid you can walk the mapped passages: the Descending Passage, the Grand Gallery and the King's Chamber.",
          lesson_id="history-ancient-egypt", world_id="pyramid-interior", tour_id="great_pyramid_interior", start_waypoint="entrance",
          aliases=("inside the great pyramid", "inside the pyramid", "great pyramid", "pyramid ke andar", "pyramid interior", "grand gallery", "king's chamber",
                   "kings chamber", "queen's chamber", "queens chamber", "subterranean chamber",
                   "enter the pyramid", "inside of the pyramid", "pyramid ke ander", "great pyramid ke andar", "पिरामिड के अंदर", "पिरामिड के भीतर", "महान पिरामिड", "ग्रेट पिरामिड", "राजा का कक्ष", "ग्रैंड गैलरी", "ಪಿರಮಿಡ್ ಒಳಗೆ", "ಪಿರಮಿಡ್‌ನ ಒಳಗೆ", "ಪಿರಮಿಡ್ಡಿನ ಒಳಗೆ", "ಮಹಾ ಪಿರಮಿಡ್", "ಗ್ರೇಟ್ ಪಿರಮಿಡ್", "பிரமிடுக்குள்", "பிரமிடுக்கு உள்ளே", "பிரமிட்டின் உள்ளே", "பிரமிடின் உள்ளே", "பெரிய பிரமிட", "కింగ్స్ ఛాంబర్", "పిరమిడ్ లోపల", "పిరమిడ్ లోపలికి", "గ్రేట్ పిరమిడ్", "గొప్ప పిరమిడ్"), spoken="the inside of the Great Pyramid"),
    Topic("history.egypt.nile", "The Nile valley", "history", "egypt", "/history/ancient-egypt?place=nile",
          "The Nile's yearly flood left fertile black silt, so Egyptian farming followed three seasons: flood, growing and harvest.",
          lesson_id="history-ancient-egypt", aliases=("nile", "nile river", "river nile", "nile flood", "akhet", "kemet",
                   "neel nadi", "नील नदी", "नील", "ನೈಲ್", "நைல்", "నైలు", "నైల్"), spoken="the Nile valley"),
    Topic("history.egypt.evidence", "How do we know? (Egypt evidence)", "history", "egypt", "/history/ancient-egypt?place=evidence",
          "Sort claims about the pyramids into evidence, interpretation and unsupported ideas.",
          lesson_id="history-ancient-egypt", aliases=("how do we know", "evidence sorting", "egypt evidence")),
    # ------------------------------------------------------------------ geography
    Topic("geography.ganga", "Follow the Ganga", "geography", "field-trip", "/geography/explorer?view=field&trip=ganga",
          "The Ganga begins as the Bhagirathi at the Gangotri glacier, crosses the northern plain and ends in the Sundarbans delta.",
          lesson_id="geography-explorer", world_id="field-ganga", tour_id="ganga_journey", start_waypoint="field:gaumukh",
          aliases=("ganga", "ganges", "the ganga", "ganga river", "ganga nadi", "गंगा", "river ganga", "bhagirathi", "gangotri", "gaumukh", "sundarbans", "delta", "deltas",
                   "ganga ji", "गंगा नदी", "भागीरथी", "गंगोत्री", "सुंदरबन", "डेल्टा", "ಗಂಗಾ", "ಗಂಗೆ", "ಸುಂದರಬನ", "ಮುಖಜಭೂಮಿ", "கங்கை", "கங்கா", "சுந்தரவன", "கழிமுக", "గంగా", "గంగ", "సుందర్‌బన్", "సుందరబన్", "డెల్టా"), spoken="the Ganga, from glacier to delta"),
    Topic("geography.monsoon", "Monsoon on the Western Ghats", "geography", "field-trip", "/geography/explorer?view=field&trip=monsoon",
          "Moist south-west monsoon winds rise over the Western Ghats and drop heavy rain on the windward side, leaving a drier rain shadow to the east.",
          lesson_id="geography-explorer", world_id="field-monsoon", tour_id="monsoon_ghats", start_waypoint="field:ghats",
          aliases=("monsoon", "western ghats", "ghats", "rain shadow", "orographic rain", "orographic rainfall", "baarish", "barish",
                   "western ghat", "मानसून", "मॉनसून", "पश्चिमी घाट", "बारिश", "ಮುಂಗಾರು", "ಮಾನ್ಸೂನ್", "ಪಶ್ಚಿಮ ಘಟ್ಟ", "பருவமழை", "மேற்குத் தொடர்ச்சி", "மேற்கு தொடர்ச்சி", "రుతుపవన", "పశ్చిమ కనుమ", "మాన్సూన్"), spoken="the monsoon on the Western Ghats"),
    Topic("geography.landforms", "Himalaya, Deccan and Thar", "geography", "field-trip", "/geography/explorer?view=field&trip=landforms",
          "Compare three landscapes: the sandy Thar desert, the old worn Deccan plateau and the high young Himalaya.",
          lesson_id="geography-explorer", world_id="field-landforms", tour_id="landforms", start_waypoint="field:thar",
          aliases=("himalaya", "himalayas", "himalayas vs deccan", "deccan", "deccan plateau", "plateau", "plain", "plateau and plain", "thar", "thar desert", "desert", "landforms", "mountains",
                   "himalay", "हिमालय", "दक्कन", "थार", "मरुस्थल", "रेगिस्तान", "पठार", "ಹಿಮಾಲಯ", "ದಖನ್", "ಥಾರ್", "ಮರುಭೂಮಿ", "ಪ್ರಸ್ಥಭೂಮಿ", "இமயமலை", "இமய", "தக்காண", "தார் பாலைவன", "பாலைவன", "பீடபூமி", "హిమాలయ", "దక్కన్", "థార్", "ఎడారి", "పీఠభూమి"), spoken="the Thar, the Deccan and the Himalaya"),
    Topic("geography.globe", "Earth Explorer globe", "geography", "globe", "/geography/explorer",
          "A 3D globe with countries, rivers, India's physical regions and the monsoon.",
          lesson_id="geography-explorer", aliases=("globe", "earth", "world map", "earth explorer", "india map", "map of india",
                   "ग्लोब", "पृथ्वी", "भारत का नक्शा", "ಗ್ಲೋಬ್", "ಭೂಮಿ ಗೋಳ", "ಭಾರತದ ನಕ್ಷೆ", "பூகோள உருண்டை", "பூமி உருண்டை", "இந்திய வரைபட", "భూగోళ", "గ్లోబ్", "భారతదేశ పటం"), spoken="the Earth Explorer globe"),
    Topic("geography.terrain", "Terrain and elevation", "geography", "terrain", "/geography/explorer?view=terrain",
          "3D relief from elevation data, with elevation profiles in metres.",
          lesson_id="geography-explorer", aliases=("terrain", "elevation", "elevation profile", "relief", "terrain view",
                   "उच्चावच", "ऊंचाई का नक्शा", "ಭೂಪ್ರದೇಶ", "நிலப்பரப்பு", "భూభాగ"), spoken="the terrain view"),
    Topic("geography.continents", "Continents and oceans", "geography", "globe", "/geography/explorer?set=world",
          "Find the seven continents and the oceans on the globe.",
          lesson_id="geography-explorer", aliases=("continents", "oceans", "continents and oceans", "seven continents",
                   "mahadweep", "महाद्वीप", "महाद्वीपों", "महासागर", "ಖಂಡಗಳ", "ಸಾಗರಗಳ", "கண்டங்கள", "பெருங்கடல்", "ఖండాలు", "ఖండాల", "మహాసముద్ర"), spoken="the continents and oceans"),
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
        Waypoint("shelf", "Component shelf", ("shelf", "component shelf", "components", "अलमारी", "शेल्फ", "ಶೆಲ್ಫ್", "அலமாரி", "షెల్ఫ్")),
        Waypoint("electricity", "Electricity bench", ("electricity bench", "battery", "bulb", "workbench", "bench", "बिजली की बेंच", "ವಿದ್ಯುತ್ ಬೆಂಚ್", "மின்சார பெஞ்ச்", "విద్యుత్ బెంచ్")),
        Waypoint("workshop", "Circuit Workshop bench", ("workshop bench", "circuit workshop bench")),
        Waypoint("physics", "Physics station", ("physics station", "pendulum", "लोलक", "पेंडुलम", "भौतिकी", "ಲೋಲಕ", "ಭೌತಶಾಸ್ತ್ರ", "ஊசல்", "இயற்பியல்", "లోలక", "భౌతిక")),
        Waypoint("chemistry", "Chemistry station", ("chemistry station", "particle chamber", "रसायन", "ರಸಾಯನ", "வேதியியல்", "రసాయన")),
        Waypoint("biology", "Biology station", ("biology station", "plant cell", "cell", "जीव विज्ञान", "पादप कोशिका", "ಜೀವಶಾಸ್ತ್ರ", "ಸಸ್ಯ ಕೋಶ", "உயிரியல்", "தாவர செல்", "జీవశాస్త్ర", "మొక్క కణ")),
    ),
    "mohenjo-daro": (
        Waypoint("street", "Main street", ("main street", "street", "road", "sadak", "सड़क", "गली", "ಬೀದಿ", "தெரு", "వీధి")),
        Waypoint("drain", "Covered drain", ("drain", "drains", "drainage", "drainage channel", "covered drain", "naali", "nali", "नाली", "ಚರಂಡಿ", "வடிகால்", "కాలువ", "మురుగు కాలువ")),
        Waypoint("well", "Street well", ("well", "street well", "kuan", "kuaan", "कुआं", "कुएं", "ಬಾವಿ", "கிணறு", "கிணற்ற", "బావి")),
        Waypoint("house", "Courtyard house", ("house", "courtyard", "courtyard house", "ghar", "घर", "मकान", "ಮನೆ", "வீடு", "வீட்ட", "ఇల్లు", "ఇంటి")),
        Waypoint("artefacts", "Artefact benches", ("artefacts", "artifacts", "seal", "seals", "beads", "weights", "pottery", "मुहर", "मुहरें", "मनके", "ಮುದ್ರೆ", "முத்திரை", "ముద్ర")),
        Waypoint("citadel", "Western mound (stairs)", ("citadel", "mound", "western mound", "टीला", "ಕೋಟೆ", "கோட்டை", "కోట")),
        Waypoint("bath", "Great Bath", ("great bath", "bath", "snanagar", "महान स्नानागार", "स्नानागार", "ಸ್ನಾನಗೃಹ", "ಮಹಾ ಸ್ನಾನ", "குளியல்", "பெருங்குளியல்", "స్నానఘట్ట", "స్నానవాటిక", "గొప్ప స్నాన")),
        Waypoint("granary", "Great Hall podium", ("granary", "great hall", "अन्नागार", "ಕಣಜ", "களஞ்சிய", "ధాన్యాగార")),
    ),
    "dholavira": (
        Waypoint("ground", "Open ground", ("open ground", "ground", "stadium")),
        Waypoint("castle", "Castle north gate", ("castle", "citadel", "north gate", "gate", "kila", "किला", "किले", "ಕೋಟೆ", "கோட்டை", "కోట")),
        Waypoint("castle-top", "On the castle", ("top of the castle", "castle top")),
        Waypoint("reservoir", "Eastern reservoir", ("reservoir", "reservoirs", "tank", "water tank", "jalashay", "talab", "जलाशय", "तालाब", "ಜಲಾಶಯ", "நீர்த்தேக்க", "జలాశయ")),
        Waypoint("bailey", "Bailey", ("bailey",)),
        Waypoint("middle-town", "Middle town", ("middle town",)),
        Waypoint("lower-town", "Lower town", ("lower town",)),
        Waypoint("stream", "Mansar stream", ("stream", "mansar", "नाला", "ಹಳ್ಳ", "ஓடை", "వాగు")),
        Waypoint("dam", "Check dam", ("dam", "check dam", "bandh", "बांध", "ಅಣೆಕಟ್ಟ", "அணை", "ఆనకట్ట")),
    ),
    "sanchi": (
        Waypoint("approach", "Southern approach", ("approach", "start")),
        Waypoint("torana-south", "South gateway", ("south gateway", "gateway", "torana", "south gate", "toran", "तोरण", "दक्षिणी तोरण", "ತೋರಣ", "தோரண", "తోరణ")),
        Waypoint("pillar", "Ashokan pillar", ("pillar", "ashokan pillar", "ashoka pillar", "stambh", "स्तंभ", "ಸ್ತಂಭ", "தூண்", "தூணு", "స్తంభ")),
        Waypoint("path", "Processional path", ("path", "processional path")),
        Waypoint("stairs", "Foot of the stairs", ("stairs", "staircase", "seedhi", "सीढ़ी", "सीढ़ियां", "ಮೆಟ್ಟಿಲು", "படிக்கட்டு", "మెట్ల")),
        Waypoint("terrace", "On the terrace", ("terrace", "medhi")),
        Waypoint("north", "North gateway", ("north gateway", "north gate")),
    ),
    "giza": (
        Waypoint("start", "North of the Great Pyramid", ("start", "north side")),
        Waypoint("stair", "Stair to the pyramid entrance", ("pyramid entrance", "entrance", "stair")),
        Waypoint("khafre", "Pyramid of Khafre", ("khafre", "pyramid of khafre", "second pyramid", "खफ़रे", "ಖಫ್ರೆ", "காஃப்ரே", "ఖఫ్రే")),
        Waypoint("menkaure", "Pyramid of Menkaure", ("menkaure", "third pyramid")),
        Waypoint("sphinx", "In front of the Sphinx", ("sphinx", "great sphinx", "स्फिंक्स", "ಸ್ಫಿಂಕ್ಸ್", "ஸ்பிங்க்ஸ்", "ஸ்பிங்க்ஸை", "స్ఫింక్స్")),
        Waypoint("causeway", "Valley Temple", ("valley temple", "causeway")),
        Waypoint("cemeteries", "Western mastaba field", ("mastaba", "mastabas", "cemetery", "tombs")),
        Waypoint("workers", "Workers' town", ("workers town", "workers' town", "workers", "lost city", "मजदूरों", "ಕಾರ್ಮಿಕ", "தொழிலாளர்", "కార్మిక")),
        Waypoint("south", "South-west viewpoint", ("viewpoint", "all three pyramids")),
    ),
    "pyramid-interior": (
        Waypoint("entrance", "Original entrance", ("entrance", "original entrance", "pyramid entrance", "प्रवेश द्वार", "ಪ್ರವೇಶದ್ವಾರ", "நுழைவாயில்", "ప్రవేశద్వార")),
        Waypoint("descending", "Descending Passage", ("descending passage",)),
        Waypoint("link", "Opening to the visitors' route", ("visitors route", "visitors' route", "tunnel")),
        Waypoint("plugs", "Below the granite plugs", ("granite plugs", "plugs")),
        Waypoint("subterranean", "Subterranean Chamber", ("subterranean chamber", "subterranean")),
        Waypoint("ascending", "Ascending Passage", ("ascending passage",)),
        Waypoint("gallery", "Foot of the Grand Gallery", ("grand gallery", "gallery", "ग्रैंड गैलरी", "ಗ್ರ್ಯಾಂಡ್ ಗ್ಯಾಲರಿ", "கிராண்ட் காலரி", "గ్రాండ్ గ్యాలరీ")),
        Waypoint("queens", "'Queen's Chamber'", ("queen's chamber", "queens chamber", "rani ka kamra", "रानी का कक्ष", "रानी के कक्ष", "ರಾಣಿಯ ಕೋಣೆ", "ராணி அறை", "ராணியின் அறை", "రాణి గది")),
        Waypoint("gallery-top", "Top of the Grand Gallery", ("top of the grand gallery", "top of the gallery")),
        Waypoint("kings", "King's Chamber", ("king's chamber", "kings chamber", "king chamber", "raja ka kamra", "राजा का कक्ष", "राजा के कक्ष", "राजा का कमरा", "ರಾಜನ ಕೋಣೆ", "மன்னர் அறை", "மன்னரின் அறை", "రాజు గది")),
    ),
}

#: Field trips are worlds made of stops (each stop is its own terrain patch).
FIELD_STOPS: dict[str, tuple[Waypoint, ...]] = {
    "field-ganga": (
        Waypoint("field:gaumukh", "Gaumukh", ("gaumukh", "source", "glacier", "gangotri", "गौमुख", "गोमुख", "स्रोत", "ಗೋಮುಖ", "கோமுகம்", "గోముఖ")),
        Waypoint("field:devprayag", "Devprayag", ("devprayag", "confluence")),
        Waypoint("field:haridwar", "Haridwar", ("haridwar", "हरिद्वार", "ಹರಿದ್ವಾರ", "ஹரித்வார்", "హరిద్వార్")),
        Waypoint("field:varanasi", "Varanasi", ("varanasi", "banaras", "kashi", "वाराणसी", "बनारस", "काशी", "ವಾರಣಾಸಿ", "ಕಾಶಿ", "வாரணாசி", "காசி", "వారణాసి", "కాశీ")),
        Waypoint("field:sundarbans", "Sundarbans", ("sundarbans", "delta", "mouth", "सुंदरबन", "डेल्टा", "ಸುಂದರಬನ", "சுந்தரவன", "సుందరబన్")),
    ),
    "field-monsoon": (Waypoint("field:ghats", "Western Ghats", ("ghats", "western ghats")),),
    "field-landforms": (
        Waypoint("field:thar", "Thar Desert", ("thar", "desert", "थार", "रेगिस्तान", "ಥಾರ್", "தார்", "థార్")),
        Waypoint("field:deccan", "Deccan Plateau", ("deccan", "plateau", "दक्कन", "ದಖನ್", "தக்காண", "దక్కన్")),
        Waypoint("field:gaumukh", "Himalaya at Gaumukh", ("himalaya", "himalayas", "mountain", "हिमालय", "ಹಿಮಾಲಯ", "இமய", "హిమాలయ")),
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
