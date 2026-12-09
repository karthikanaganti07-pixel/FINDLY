"""Campus locations with coordinates and zones for Location Intelligence & proximity matching."""

import math
from typing import Optional

CAMPUS_LOCATIONS = [
    {
        "id": "library",
        "name": "Central Library",
        "zone": "Academic Core",
        "type": "Library",
        "x": 45,
        "y": 38,
        "description": "Main 4-story university library, reading rooms, and digital media commons",
        "aliases": ["library", "central library", "reading room", "library desk", "2nd floor study"],
    },
    {
        "id": "cafeteria",
        "name": "Student Union Cafeteria",
        "zone": "Student Hub",
        "type": "Cafeteria",
        "x": 70,
        "y": 54,
        "description": "Main dining hall, coffee counter, and outdoor patio tables",
        "aliases": ["cafeteria", "cafe", "dining hall", "food court", "canteen", "coffee shop"],
    },
    {
        "id": "science_lab",
        "name": "Innovation & Science Lab",
        "zone": "STEM Quarter",
        "type": "Laboratory",
        "x": 24,
        "y": 34,
        "description": "Chemistry, physics, and computing laboratories",
        "aliases": ["laboratory", "lab", "science lab", "computer lab", "stem building"],
    },
    {
        "id": "classroom_block",
        "name": "Academic Classroom Block A",
        "zone": "Academic Core",
        "type": "Classroom",
        "x": 28,
        "y": 57,
        "description": "Lecture halls 101-320 and seminar rooms",
        "aliases": ["classroom", "lecture hall", "room 204", "block a", "class"],
    },
    {
        "id": "auditorium",
        "name": "Grand Auditorium",
        "zone": "Cultural Wing",
        "type": "Auditorium",
        "x": 74,
        "y": 34,
        "description": "1,200-seat main auditorium, backstage lobby, and event foyer",
        "aliases": ["auditorium", "main hall", "event hall", "theater", "stage"],
    },
    {
        "id": "sports_ground",
        "name": "University Sports Ground",
        "zone": "Athletics Complex",
        "type": "Sports ground",
        "x": 82,
        "y": 72,
        "description": "Track field, basketball courts, gym entrance, and bleachers",
        "aliases": ["sports ground", "stadium", "field", "gym", "track", "athletics"],
    },
    {
        "id": "study_hall",
        "name": "24/7 Study Hall",
        "zone": "Academic Core",
        "type": "Campus building",
        "x": 52,
        "y": 26,
        "description": "Quiet late-night collaborative pods and charging stations",
        "aliases": ["study hall", "study lounge", "quiet room", "study center"],
    },
    {
        "id": "parking_area",
        "name": "North Parking Area",
        "zone": "Transit Perimeter",
        "type": "Parking area",
        "x": 18,
        "y": 72,
        "description": "Student & visitor parking lot, bike racks, and shuttle stop",
        "aliases": ["parking", "parking area", "lot a", "bike rack", "shuttle stop"],
    },
    {
        "id": "main_building",
        "name": "Founders Main Building",
        "zone": "Administration",
        "type": "Campus building",
        "x": 50,
        "y": 70,
        "description": "Administration offices, registrar desk, and Lost & Found Central Desk",
        "aliases": ["campus building", "main building", "admin", "founders hall", "reception"],
    },
    {
        "id": "other",
        "name": "Other Campus Location",
        "zone": "General Campus",
        "type": "Other",
        "x": 16,
        "y": 18,
        "description": "Walkways, lawns, or unspecified campus spots",
        "aliases": ["other", "walkway", "quad", "campus"],
    },
]

LOCATION_BY_ID = {loc["id"]: loc for loc in CAMPUS_LOCATIONS}
LOCATION_BY_NAME = {loc["name"].lower(): loc for loc in CAMPUS_LOCATIONS}


def resolve_location(location_name: Optional[str], location_id: Optional[str] = None) -> dict:
    if location_id and location_id in LOCATION_BY_ID:
        return LOCATION_BY_ID[location_id]
    text = (location_name or "").strip().lower()
    if text in LOCATION_BY_NAME:
        return LOCATION_BY_NAME[text]
    for loc in CAMPUS_LOCATIONS:
        if any(alias in text for alias in loc["aliases"]):
            return loc
    return LOCATION_BY_ID["other"]


def compute_location_proximity(
    loc_a_name: Optional[str],
    loc_a_id: Optional[str],
    loc_b_name: Optional[str],
    loc_b_id: Optional[str],
) -> tuple[float, str]:
    """Return (score in [0.0, 1.0], explanation)."""
    a = resolve_location(loc_a_name, loc_a_id)
    b = resolve_location(loc_b_name, loc_b_id)

    if a["id"] == b["id"] and a["id"] != "other":
        return 1.0, f"Same campus location ({a['name']})"

    dist = math.hypot(a["x"] - b["x"], a["y"] - b["y"])
    # Max meaningful campus diagonal ~ 95 units
    score = max(0.0, round(1.0 - (dist / 85.0), 4))
    if a["zone"] == b["zone"] and a["id"] != "other" and b["id"] != "other":
        score = min(1.0, round(max(score, 0.72), 4))
        return score, f"Same campus zone ({a['zone']}: {a['name']} & {b['name']})"
    if score >= 0.70:
        return score, f"Nearby locations ({a['name']} near {b['name']})"
    if score >= 0.40:
        return score, f"Moderate campus distance ({a['name']} to {b['name']})"
    return score, f"Different campus areas ({a['name']} vs {b['name']})"
