"""Subject / topic registry (mirrors frontend/src/features/subjects/registry.ts statuses)."""

SUBJECTS: list[dict] = [
    {"id": "science", "title": "Science", "topics": [
        {"id": "electricity", "status": "available", "missions": ["electricity_01", "electricity_02", "electricity_03"]},
        {"id": "circuit-workshop", "status": "available", "lesson": "science-circuit-workshop"},
        {"id": "breadboard", "status": "coming_next"},
        {"id": "physics", "status": "available", "lesson": "science-lab-stations"},
        {"id": "chemistry", "status": "available", "lesson": "science-lab-stations"},
        {"id": "biology", "status": "available", "lesson": "science-lab-stations"},
    ]},
    {"id": "history", "title": "History", "topics": [
        {"id": "india", "status": "available", "lessons": ["history-india-indus", "history-india-dholavira", "history-india-sanchi"], "sites": ["mohenjo-daro", "dholavira", "sanchi"]},
        {"id": "ancient-egypt", "status": "available", "lesson": "history-ancient-egypt"},
    ]},
    {"id": "geography", "title": "Geography", "topics": [
        {"id": "globe", "status": "available", "lesson": "geography-explorer"},
        {"id": "terrain", "status": "available", "lesson": "geography-explorer"},
        {"id": "field-trips", "status": "available", "lesson": "geography-explorer"},
    ]},
]
