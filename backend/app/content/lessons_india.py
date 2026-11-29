"""Site-specific Indian History lessons: Dholavira (Harappan water management) and Sanchi Stupa 1.

Research date 2026-11-29. Wikipedia is used as a labelled tertiary fallback where primary pages
(UNESCO, ASI) blocked automated access; those primary pages are recorded as "search snippet".
"""
from app.content.schema import Lesson

S = dict

DHOLAVIRA = Lesson.model_validate({
    "id": "history-india-dholavira",
    "site": "dholavira",
    "subject": "history",
    "topic": "india",
    "title": "Dholavira: Water in a Dry Land",
    "grades": "Classes 6-8",
    "briefing": "Dholavira is a Harappan city in Kachchh, Gujarat, built of stone between two seasonal streams. Follow the water from the streams into the reservoirs and explain why storing it mattered.",
    "sources": [
        S(id="wiki-dholavira", title="Dholavira", publisher="Wikipedia (tertiary; check cited works, e.g. R. S. Bisht's excavation reports)", url="https://en.wikipedia.org/wiki/Dholavira", verification="page read"),
        S(id="unesco-1645", title="Dholavira: a Harappan City", publisher="UNESCO World Heritage Centre", url="https://whc.unesco.org/en/list/1645/", verification="search snippet - check before publishing"),
        S(id="unesco-dossier", title="Dholavira nomination dossier", publisher="UNESCO World Heritage Centre", url="https://whc.unesco.org/document/189324", verification="search snippet - check before publishing"),
        S(id="archaeology-2000", title="Aqua Harappa (news brief, 2000)", publisher="Archaeology Magazine (Archaeological Institute of America)", url="https://archive.archaeology.org/0011/newsbriefs/aqua.html", verification="page read"),
    ],
    "facts": [
        S(id="setting", text="Dholavira lies in Kachchh, Gujarat, between two seasonal streams: the Mansar to the north and the Manhar to the south.", status="evidence", confidence="high", site="dholavira", sources=["wiki-dholavira"]),
        S(id="stone", text="Unlike brick-built Mohenjo-daro and Harappa, Dholavira's surviving buildings are made of stone.", status="evidence", confidence="high", site="dholavira", sources=["wiki-dholavira"]),
        S(id="layout", text="The fortified city has distinct parts: a castle (citadel) with a bailey beside it, a large open ground, a walled middle town and a lower town.", status="evidence", confidence="medium", site="dholavira", sources=["unesco-1645", "wiki-dholavira"], reconstruction_notes="Zone positions in the model follow published descriptions; exact outlines are simplified."),
        S(id="size", text="The walled city measures about 771 m by 617 m (roughly 47-50 hectares; sources differ).", status="approximate", confidence="medium", site="dholavira", sources=["wiki-dholavira", "archaeology-2000"]),
        S(id="dams", text="Check dams on the seasonal streams diverted rainwater towards the city's reservoirs.", status="evidence", confidence="medium", site="dholavira", sources=["wiki-dholavira", "unesco-dossier"]),
        S(id="reservoirs", text="Sixteen or more reservoirs were built; the largest excavated one is about 80 m long, 12 m wide and 7 m deep. Sources differ on exactly where the large reservoirs sit around the castle.", status="evidence", confidence="medium", site="dholavira", sources=["wiki-dholavira", "archaeology-2000", "unesco-1645"], reconstruction_notes="Reservoir positions in the model are approximate."),
        S(id="dates", text="Occupation ran in stages from about the middle of the third millennium BCE, with gaps; newer radiocarbon dates suggest the earliest stages may be older. Dates differ between studies.", status="debated", confidence="medium", site="dholavira", sources=["wiki-dholavira", "archaeology-2000"]),
        S(id="signboard", text="A board of ten large Indus signs was found near the castle's north gate. The Indus script is undeciphered, so we cannot read it; calling it a 'signboard' is an interpretation.", status="interpretation", confidence="medium", site="dholavira", sources=["wiki-dholavira"], reconstruction_notes="The model shows a plain board; the real sign shapes are not reproduced."),
        S(id="ground", text="A large open ground (about 283 m by 48 m) lies between the castle and the middle town. It has been interpreted as a ceremonial ground, stadium or market; its function is debated.", status="debated", confidence="medium", site="dholavira", sources=["archaeology-2000"]),
        S(id="model", text="This 3D Dholavira is a simplified reconstruction, separate from Mohenjo-daro. Wall heights, building forms and water levels are illustrative.", status="reconstruction", confidence="high", site="dholavira", sources=["wiki-dholavira"]),
    ],
    "missions": [
        S(id="dholavira_water", title="Follow the Water", objective="Trace seasonal water into storage and explain why water management mattered in a dry region.",
          prompt="Explain how Dholavira's people collected and stored water, and why that mattered in a dry region.",
          ideas=[
              S(id="dry", label="the region is dry / rain is seasonal", patterns=[r"\bdry\b", r"arid", r"desert", r"little rain", r"less rain", r"seasonal", r"monsoon", r"scarce", r"short"]),
              S(id="streams", label="seasonal streams brought the water", patterns=[r"stream", r"mansar", r"manhar", r"river", r"flow"]),
              S(id="dams", label="dams and channels diverted it", patterns=[r"\bdam", r"channel", r"divert", r"block", r"guide"]),
              S(id="store", label="reservoirs stored it for later", patterns=[r"reservoir", r"stor", r"tank", r"save", r"keep", r"later", r"rest of the year", r"dry season"]),
          ], required=3, required_visits=["stream", "dam", "reservoir", "castle", "season:monsoon", "season:dry"], allowed_visits=["bailey", "ground", "middle-town", "lower-town", "signboard"],
          misconceptions=[S(id="mixed_bath", patterns=[r"great bath"], response="Careful: the Great Bath is at Mohenjo-daro, not Dholavira. Dholavira is known for its reservoirs and stone construction.")],
          follow_ups={"store": "What happened to the stored water after the rainy season ended?", "dams": "How did the dams change where the stream water went?"},
          fact_ids=["setting", "dams", "reservoirs", "stone"],
          praise="You traced water from seasonal streams into storage and explained why it mattered."),
    ],
})

SANCHI = Lesson.model_validate({
    "id": "history-india-sanchi",
    "site": "sanchi",
    "subject": "history",
    "topic": "india",
    "title": "Sanchi: One Stupa, Many Builders",
    "grades": "Classes 6-8",
    "briefing": "The Great Stupa at Sanchi (Madhya Pradesh) was built in phases over several centuries. Switch between the phases, find the stupa's parts and explain what the monument and its inscriptions tell us.",
    "sources": [
        S(id="wiki-sanchi", title="Sanchi", publisher="Wikipedia (tertiary; check cited works)", url="https://en.wikipedia.org/wiki/Sanchi", verification="page read"),
        S(id="unesco-524", title="Buddhist Monuments at Sanchi", publisher="UNESCO World Heritage Centre", url="https://whc.unesco.org/en/list/524/", verification="search snippet - check before publishing"),
        S(id="britannica-stupa", title="Great Stupa (Sanchi)", publisher="Encyclopaedia Britannica", url="https://www.britannica.com/place/Great-Stupa-Buddhist-monument-Sanchi-India", verification="search snippet - check before publishing"),
    ],
    "facts": [
        S(id="ashoka_phase", text="The first stupa was a brick dome built under the Mauryan emperor Ashoka in the 3rd century BCE, about half the size of today's dome.", status="evidence", confidence="medium", site="sanchi", period="Mauryan, 3rd century BCE", sources=["wiki-sanchi"]),
        S(id="shunga_phase", text="In the 2nd century BCE (Shunga period) the stupa was nearly doubled in size and cased in stone; the plain ground railing dates to about 150 BCE.", status="evidence", confidence="medium", site="sanchi", period="Shunga, 2nd century BCE", sources=["wiki-sanchi"]),
        S(id="dimensions", text="Today's dome is about 36.6 m across and 16.5 m high, not counting the railing and umbrella.", status="evidence", confidence="high", site="sanchi", sources=["wiki-sanchi"]),
        S(id="parts", text="Its parts include the dome (anda), a raised circular terrace (medhi) reached by a double staircase, a square railing on top (harmika) around a shaft with three stacked umbrellas (chhatra), and a stone railing (vedika) around the path for walking around the stupa.", status="evidence", confidence="high", site="sanchi", sources=["wiki-sanchi"]),
        S(id="toranas", text="Four carved stone gateways (toranas) were added in the Satavahana period. The south gateway is thought to be the oldest, dated by its inscription to about 50 BCE-0 CE; the others date to the 1st century CE.", status="evidence", confidence="medium", site="sanchi", period="Satavahana, c. 50 BCE - 1st century CE", sources=["wiki-sanchi"]),
        S(id="torana_height", text="Each gateway is roughly 10 m tall.", status="approximate", confidence="low", site="sanchi", sources=["britannica-stupa"]),
        S(id="pillar", text="An Ashokan pillar stands to the right of the south gateway. Only its lower stump remains in place; it carries a damaged Brahmi inscription (the Schism Edict), and its lion capital is in the site museum.", status="evidence", confidence="high", site="sanchi", sources=["wiki-sanchi"]),
        S(id="inscriptions", text="Inscriptions at Sanchi record gifts from many donors, which is evidence that the monument was supported by communities as well as rulers.", status="interpretation", confidence="medium", site="sanchi", sources=["wiki-sanchi"]),
        S(id="model", text="This 3D stupa is a simplified massing model. Carvings on the gateways are not reproduced, and phase outlines (especially the earlier brick dome) are approximate.", status="reconstruction", confidence="high", site="sanchi", sources=["wiki-sanchi"]),
    ],
    "missions": [
        S(id="sanchi_phases", title="Read the Building Phases", objective="Identify the stupa's parts and explain how different builders added to it over time.",
          prompt="Explain how the Great Stupa changed from Ashoka's time to the Satavahana period, and what that tells us about who supported it.",
          ideas=[
              S(id="ashoka", label="Ashoka's first brick stupa", patterns=[r"ashoka", r"maurya", r"\bbrick", r"first", r"smaller", r"half"]),
              S(id="enlarged", label="later enlarged and cased in stone", patterns=[r"shunga", r"enlarg", r"bigger", r"doubl", r"stone", r"cas", r"railing"]),
              S(id="gateways", label="gateways (toranas) added later", patterns=[r"torana", r"gateway", r"gate", r"satavahana"]),
              S(id="patrons", label="evidence of patrons / donors / inscriptions", patterns=[r"inscri", r"donor", r"gift", r"patron", r"support", r"communit", r"edict"]),
          ], required=3, required_visits=["phase:ashoka", "phase:shunga", "phase:satavahana", "anda", "harmika", "torana-south", "pillar"], allowed_visits=["medhi", "vedika"],
          misconceptions=[S(id="single_build", patterns=[r"built (all )?at once", r"one king built (all|everything)", r"ashoka built (all|everything|the gateways)"], response="The stupa was not built all at once. Ashoka's brick stupa was later enlarged and cased in stone, and the gateways were added later still.")],
          follow_ups={"gateways": "Which part of the stupa came last, and roughly when?", "patrons": "What can the inscriptions tell us that the building alone cannot?"},
          fact_ids=["ashoka_phase", "shunga_phase", "toranas", "inscriptions"],
          praise="You read the monument as layers of history and connected it to the people who supported it."),
    ],
})
