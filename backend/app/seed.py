"""Automatic realistic demo dataset & sample item photograph generator."""

import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from PIL import Image, ImageDraw
from sqlalchemy.orm import Session

from .agents.orchestrator import orchestrator
from .agents.recovery_agent import RecoveryCoordinatorAgent
from .agents.verification_agent import OwnershipVerificationAgent
from .config import settings
from .models import Claim, FoundItem, LostItem, MatchRecord, SystemConfig, User
from .security import hash_password


def _generate_item_image(
    filename: str,
    bg_rgb: tuple[int, int, int],
    item_rgb: tuple[int, int, int],
    accent_rgb: tuple[int, int, int],
    shape: str,
    variant: int = 0,
) -> str:
    """Render crisp, recognizable item illustrations as real PNGs for CV hashing & UI previews."""
    dest: Path = settings.DEMO_UPLOAD_DIR / filename
    if not dest.exists():
        w, h = 480, 360
        img = Image.new("RGB", (w, h), bg_rgb)
        draw = ImageDraw.Draw(img)

        # Subtle table/surface grid
        for x in range(0, w, 40):
            draw.line([(x, 0), (x, h)], fill=(max(0, bg_rgb[0] - 8), max(0, bg_rgb[1] - 8), max(0, bg_rgb[2] - 8)), width=1)

        dx = 12 if variant == 1 else 0
        dy = 8 if variant == 1 else 0

        if shape == "phone":
            draw.rounded_rectangle([165 + dx, 45 + dy, 315 + dx, 315 + dy], radius=24, fill=item_rgb, outline=accent_rgb, width=4)
            draw.rounded_rectangle([176 + dx, 62 + dy, 304 + dx, 292 + dy], radius=14, fill=(38, 44, 58))
            draw.ellipse([234 + dx, 51 + dy, 246 + dx, 58 + dy], fill=accent_rgb)
            # Camera/wallpaper geometric accent
            draw.polygon([(195 + dx, 240 + dy), (245 + dx, 140 + dy), (295 + dx, 240 + dy)], fill=accent_rgb)
        elif shape == "wallet":
            draw.rounded_rectangle([105 + dx, 95 + dy, 375 + dx, 265 + dy], radius=20, fill=item_rgb, outline=accent_rgb, width=4)
            draw.line([(105 + dx, 145 + dy), (375 + dx, 145 + dy)], fill=accent_rgb, width=3)
            draw.rounded_rectangle([290 + dx, 165 + dy, 365 + dx, 205 + dy], radius=8, fill=accent_rgb)
        elif shape == "idcard":
            draw.rounded_rectangle([95 + dx, 85 + dy, 385 + dx, 275 + dy], radius=16, fill=item_rgb, outline=accent_rgb, width=4)
            draw.rectangle([95 + dx, 85 + dy, 385 + dx, 128 + dy], fill=accent_rgb)
            draw.rounded_rectangle([120 + dx, 145 + dy, 195 + dx, 235 + dy], radius=10, fill=(205, 214, 228))
            draw.rectangle([215 + dx, 155 + dy, 355 + dx, 172 + dy], fill=(120, 134, 158))
            draw.rectangle([215 + dx, 188 + dy, 325 + dx, 202 + dy], fill=(165, 175, 192))
        elif shape == "charger":
            draw.rounded_rectangle([155 + dx, 105 + dy, 305 + dx, 245 + dy], radius=18, fill=item_rgb, outline=accent_rgb, width=4)
            draw.rectangle([305 + dx, 155 + dy, 355 + dx, 195 + dy], fill=accent_rgb)
            draw.arc([85 + dx, 170 + dy, 175 + dx, 290 + dy], start=90, end=270, fill=accent_rgb, width=8)
        elif shape == "backpack":
            draw.rounded_rectangle([135 + dx, 70 + dy, 345 + dx, 305 + dy], radius=45, fill=item_rgb, outline=accent_rgb, width=4)
            draw.rounded_rectangle([165 + dx, 175 + dy, 315 + dx, 275 + dy], radius=18, fill=accent_rgb)
            draw.arc([195 + dx, 40 + dy, 285 + dx, 95 + dy], start=180, end=360, fill=accent_rgb, width=8)
        elif shape == "bottle":
            draw.rounded_rectangle([185 + dx, 85 + dy, 295 + dx, 315 + dy], radius=24, fill=item_rgb, outline=accent_rgb, width=4)
            draw.rounded_rectangle([208 + dx, 48 + dy, 272 + dx, 88 + dy], radius=8, fill=accent_rgb)
            draw.rectangle([185 + dx, 190 + dy, 295 + dx, 225 + dy], fill=accent_rgb)
        elif shape == "earbuds":
            draw.rounded_rectangle([150 + dx, 95 + dy, 330 + dx, 265 + dy], radius=46, fill=item_rgb, outline=accent_rgb, width=4)
            draw.line([(150 + dx, 165 + dy), (330 + dx, 165 + dy)], fill=accent_rgb, width=4)
            draw.ellipse([232 + dx, 185 + dy, 248 + dx, 201 + dy], fill=(46, 204, 113))
        elif shape == "notebook":
            draw.rounded_rectangle([135 + dx, 55 + dy, 345 + dx, 305 + dy], radius=12, fill=item_rgb, outline=accent_rgb, width=4)
            for y in range(75, 295, 24):
                draw.ellipse([122 + dx, y + dy, 146 + dx, y + 12 + dy], outline=accent_rgb, width=3)
            draw.rectangle([180 + dx, 105 + dy, 310 + dx, 145 + dy], fill=accent_rgb)
        elif shape == "keys":
            draw.ellipse([135 + dx, 115 + dy, 225 + dx, 205 + dy], outline=accent_rgb, width=10)
            draw.rectangle([220 + dx, 150 + dy, 355 + dx, 170 + dy], fill=item_rgb)
            draw.rectangle([305 + dx, 170 + dy, 322 + dx, 195 + dy], fill=item_rgb)
            draw.rectangle([332 + dx, 170 + dy, 348 + dx, 190 + dy], fill=item_rgb)
        else:  # glasses
            draw.ellipse([110 + dx, 130 + dy, 220 + dx, 225 + dy], outline=item_rgb, width=8)
            draw.ellipse([260 + dx, 130 + dy, 370 + dx, 225 + dy], outline=item_rgb, width=8)
            draw.line([(220 + dx, 168 + dy), (260 + dx, 168 + dy)], fill=accent_rgb, width=6)

        img.save(dest, format="PNG")
    return f"/uploads/demo/{filename}"


def seed_demo_data(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    # Ensure default matchmaking weights exist
    if not db.query(SystemConfig).filter(SystemConfig.key == "match_weights").first():
        db.add(SystemConfig(key="match_weights", value=dict(settings.DEFAULT_WEIGHTS)))

    # 1. Demo Users (passwords read from env or generated ephemerally; never exposed in responses)
    demo_user_pw = os.getenv("DEMO_USER_PASSWORD") or secrets.token_urlsafe(16)
    demo_admin_pw = os.getenv("DEMO_ADMIN_PASSWORD") or secrets.token_urlsafe(16)
    maya = User(
        name="Maya Patel",
        email="maya.patel@findly.edu",
        password_hash=hash_password(demo_user_pw),
        role="user",
        phone="555-0142",
        department="Computer Science",
    )
    alex = User(
        name="Alex Rivera",
        email="alex.rivera@findly.edu",
        password_hash=hash_password(demo_user_pw),
        role="user",
        phone="555-0188",
        department="Mechanical Engineering",
    )
    elena = User(
        name="Elena Rostova",
        email="elena.rostova@findly.edu",
        password_hash=hash_password(demo_user_pw),
        role="user",
        phone="555-0193",
        department="Biology & Pre-Med",
    )
    admin = User(
        name="Jordan Vance",
        email="admin@findly.edu",
        password_hash=hash_password(demo_admin_pw),
        role="admin",
        phone="555-0100",
        department="Campus Safety & Lost/Found Ops",
    )
    db.add_all([maya, alex, elena, admin])
    db.commit()
    for u in (maya, alex, elena, admin):
        db.refresh(u)

    now = datetime.now(timezone.utc)

    # Generate realistic sample images
    imgs = {
        "phone_lost": _generate_item_image("phone_lost.png", (236, 240, 248), (24, 26, 34), (99, 102, 241), "phone", 0),
        "phone_found": _generate_item_image("phone_found.png", (230, 235, 245), (28, 30, 38), (92, 98, 236), "phone", 1),
        "wallet_lost": _generate_item_image("wallet_lost.png", (242, 244, 249), (38, 78, 168), (24, 48, 112), "wallet", 0),
        "wallet_found": _generate_item_image("wallet_found.png", (238, 241, 246), (42, 82, 174), (26, 52, 118), "wallet", 1),
        "id_lost": _generate_item_image("id_lost.png", (244, 246, 252), (250, 250, 255), (59, 130, 246), "idcard", 0),
        "id_found": _generate_item_image("id_found.png", (240, 243, 250), (248, 250, 255), (55, 125, 240), "idcard", 1),
        "charger_lost": _generate_item_image("charger_lost.png", (243, 245, 248), (235, 238, 244), (100, 116, 139), "charger", 0),
        "charger_found": _generate_item_image("charger_found.png", (238, 240, 245), (232, 235, 241), (96, 110, 132), "charger", 1),
        "bag_lost": _generate_item_image("bag_lost.png", (240, 242, 248), (30, 48, 92), (79, 70, 229), "backpack", 0),
        "bag_found": _generate_item_image("bag_found.png", (236, 239, 246), (34, 52, 98), (75, 66, 220), "backpack", 1),
        "bottle_lost": _generate_item_image("bottle_lost.png", (240, 247, 246), (20, 158, 148), (15, 118, 110), "bottle", 0),
        "bottle_found": _generate_item_image("bottle_found.png", (236, 244, 243), (24, 162, 152), (18, 122, 114), "bottle", 1),
        "earbuds_lost": _generate_item_image("earbuds_lost.png", (242, 244, 250), (246, 248, 252), (148, 163, 184), "earbuds", 0),
        "earbuds_found": _generate_item_image("earbuds_found.png", (238, 240, 248), (242, 244, 249), (142, 156, 178), "earbuds", 1),
        "notebook_lost": _generate_item_image("notebook_lost.png", (248, 244, 240), (190, 52, 62), (244, 236, 220), "notebook", 0),
        "notebook_found": _generate_item_image("notebook_found.png", (244, 240, 236), (184, 48, 58), (240, 232, 216), "notebook", 1),
        "keys_lost": _generate_item_image("keys_lost.png", (242, 244, 248), (168, 176, 190), (217, 119, 6), "keys", 0),
        "keys_found": _generate_item_image("keys_found.png", (238, 240, 246), (162, 170, 184), (212, 114, 12), "keys", 1),
        "glasses_lost": _generate_item_image("glasses_lost.png", (245, 243, 240), (120, 74, 44), (79, 70, 229), "glasses", 0),
    }

    # 2. Lost Items (10 realistic records)
    lost_specs = [
        {
            "user_id": maya.id,
            "title": "Black Samsung Galaxy Smartphone",
            "category": "Electronics",
            "description": "Black Samsung smartphone in a matte charcoal bumper case left on a study table.",
            "image_urls": [imgs["phone_lost"]],
            "location_id": "library",
            "location_name": "Central Library",
            "location_detail": "2nd Floor Quiet Reading Room",
            "lost_at": now - timedelta(hours=10),
            "distinctive_features": "Mountain lockscreen wallpaper and a tiny hexagonal sticker inside the clear corner",
            "color": "Black",
            "brand": "Samsung",
            "identifying_characteristics": "Mountain peak lockscreen, hexagonal prism sticker under matte case",
        },
        {
            "user_id": maya.id,
            "title": "Blue Leather Bifold Wallet",
            "category": "Wallets",
            "description": "Navy blue leather wallet misplaced near the lunch pickup counter.",
            "image_urls": [imgs["wallet_lost"]],
            "location_id": "cafeteria",
            "location_name": "Student Union Cafeteria",
            "location_detail": "Patio seating row B",
            "lost_at": now - timedelta(days=1, hours=4),
            "distinctive_features": "Embossed initials MP on inside flap, metro transit card inside",
            "color": "Blue",
            "brand": "Fossil",
            "identifying_characteristics": "Initials MP stamped inside, blue metro transit card",
        },
        {
            "user_id": elena.id,
            "title": "University Student ID Card",
            "category": "ID Cards",
            "description": "University student ID badge with blue lanyard dropped outside bio lab.",
            "image_urls": [imgs["id_lost"]],
            "location_id": "science_lab",
            "location_name": "Innovation & Science Lab",
            "location_detail": "Lab 204 Corridor",
            "lost_at": now - timedelta(days=4),
            "distinctive_features": "Biology Society holographic sticker on the back",
            "color": "White",
            "brand": "Campus ID",
            "identifying_characteristics": "Elena Rostova, Biology Society hologram sticker on reverse",
        },
        {
            "user_id": maya.id,
            "title": "MacBook 65W USB-C Laptop Charger",
            "category": "Electronics",
            "description": "White USB-C laptop power adapter with braided cable left under lecture seat.",
            "image_urls": [imgs["charger_lost"]],
            "location_id": "classroom_block",
            "location_name": "Academic Classroom Block A",
            "location_detail": "Lecture Hall 108",
            "lost_at": now - timedelta(hours=18),
            "distinctive_features": "Violet velcro cable tie wrapped around the USB-C cord",
            "color": "White",
            "brand": "Apple",
            "identifying_characteristics": "Violet velcro strap and tiny sharpie dot near plug",
        },
        {
            "user_id": alex.id,
            "title": "Navy North Face Commuter Backpack",
            "category": "Bags",
            "description": "Navy blue laptop backpack with padded shoulder straps left after seminar.",
            "image_urls": [imgs["bag_lost"]],
            "location_id": "auditorium",
            "location_name": "Grand Auditorium",
            "location_detail": "Row F aisle seat",
            "lost_at": now - timedelta(days=2, hours=2),
            "distinctive_features": "Robotics club enamel pin on front zipper pocket",
            "color": "Navy",
            "brand": "North Face",
            "identifying_characteristics": "Robotics club gear enamel pin and engineering calculator inside",
        },
        {
            "user_id": elena.id,
            "title": "Teal Insulated Water Bottle",
            "category": "Accessories",
            "description": "Teal stainless steel insulated HydroFlask water bottle left near track bleachers.",
            "image_urls": [imgs["bottle_lost"]],
            "location_id": "sports_ground",
            "location_name": "University Sports Ground",
            "location_detail": "East bleachers",
            "lost_at": now - timedelta(days=5),
            "distinctive_features": "National Park sticker on the lower side",
            "color": "Teal",
            "brand": "HydroFlask",
            "identifying_characteristics": "Yosemite National Park decal near base",
        },
        {
            "user_id": maya.id,
            "title": "White Wireless Earbuds Charging Case",
            "category": "Electronics",
            "description": "White AirPods Pro wireless earbuds inside charging case left at desk pod.",
            "image_urls": [imgs["earbuds_lost"]],
            "location_id": "study_hall",
            "location_name": "24/7 Study Hall",
            "location_detail": "Pod 7 charging station",
            "lost_at": now - timedelta(days=6),
            "distinctive_features": "Engraved constellation icon on front lid",
            "color": "White",
            "brand": "Apple",
            "identifying_characteristics": "Laser engraved constellation icon and custom foam tips",
        },
        {
            "user_id": alex.id,
            "title": "Red Hardcover Engineering Notebook",
            "category": "Books",
            "description": "Red spiral/hardcover Moleskine notebook filled with thermodynamics sketches.",
            "image_urls": [imgs["notebook_lost"]],
            "location_id": "classroom_block",
            "location_name": "Academic Classroom Block A",
            "location_detail": "Seminar Room 212",
            "lost_at": now - timedelta(days=1, hours=8),
            "distinctive_features": "Page 14 has green sticky bookmark labeled 'Fluid Mechanics Exam'",
            "color": "Red",
            "brand": "Moleskine",
            "identifying_characteristics": "Green sticky tab on page 14, thermodynamics diagram on cover inside",
        },
        {
            "user_id": elena.id,
            "title": "Silver Dorm Keys with Brass Tag",
            "category": "Keys",
            "description": "Set of three silver keys on a brass carabiner ring dropped near bike rack.",
            "image_urls": [imgs["keys_lost"]],
            "location_id": "parking_area",
            "location_name": "North Parking Area",
            "location_detail": "West Bike Rack",
            "lost_at": now - timedelta(days=2, hours=6),
            "distinctive_features": "Brass tag stamped with '204-B' and mini blue flashlight",
            "color": "Silver",
            "brand": "Yale",
            "identifying_characteristics": "Stamped brass tag 204-B and mini blue LED keychain light",
        },
        {
            "user_id": maya.id,
            "title": "Tortoiseshell Reading Glasses",
            "category": "Accessories",
            "description": "Brown tortoiseshell frame prescription glasses in a gray felt sleeve.",
            "image_urls": [imgs["glasses_lost"]],
            "location_id": "main_building",
            "location_name": "Founders Main Building",
            "location_detail": "Registrar Lobby",
            "lost_at": now - timedelta(hours=5),
            "distinctive_features": "Small gold hinge accent and microfiber cloth with campus crest",
            "color": "Brown",
            "brand": "Ray-Ban",
            "identifying_characteristics": "Gray felt pouch with campus crest cleaning cloth",
        },
    ]

    lost_records: list[LostItem] = []
    for spec in lost_specs:
        item = LostItem(**spec, contact_preference="In-app notification", status="open")
        db.add(item)
        lost_records.append(item)
    db.commit()
    for item in lost_records:
        db.refresh(item)

    # 3. Found Items (9 matching + 1 extra)
    found_specs = [
        {
            "user_id": alex.id,
            "title": "Black Samsung Phone Found in Library",
            "category": "Electronics",
            "description": "Found a black Samsung smartphone with a matte protective case on a reading table.",
            "image_urls": [imgs["phone_found"]],
            "location_id": "library",
            "location_name": "Central Library",
            "location_detail": "2nd Floor Quiet Study Wing",
            "found_at": now - timedelta(hours=8),
            "distinctive_characteristics": "Mountain peak wallpaper on lockscreen and hexagonal prism sticker tucked in corner",
            "color": "Black",
            "brand": "Samsung",
            "storage_location": "Central Library Security Desk",
            "finder_contact": "alex.rivera@findly.edu",
        },
        {
            "user_id": elena.id,
            "title": "Blue Leather Wallet",
            "category": "Wallets",
            "description": "Blue Fossil wallet found under an outdoor dining table near the cafeteria.",
            "image_urls": [imgs["wallet_found"]],
            "location_id": "cafeteria",
            "location_name": "Student Union Cafeteria",
            "location_detail": "Outdoor patio table 6",
            "found_at": now - timedelta(days=1, hours=2),
            "distinctive_characteristics": "Embossed initials MP inside flap and blue metro transit card",
            "color": "Blue",
            "brand": "Fossil",
            "storage_location": "Student Union Lost & Found Desk",
            "finder_contact": "elena.rostova@findly.edu",
        },
        {
            "user_id": alex.id,
            "title": "Student ID Badge",
            "category": "ID Cards",
            "description": "University student ID card on a blue lanyard found outside the biology laboratory.",
            "image_urls": [imgs["id_found"]],
            "location_id": "science_lab",
            "location_name": "Innovation & Science Lab",
            "location_detail": "Outside Lab 204",
            "found_at": now - timedelta(days=3, hours=22),
            "distinctive_characteristics": "Elena Rostova on card front, Biology Society hologram sticker on back",
            "color": "White",
            "brand": "Campus ID",
            "storage_location": "Science Building Reception",
            "finder_contact": "alex.rivera@findly.edu",
        },
        {
            "user_id": elena.id,
            "title": "White USB-C Laptop Charger",
            "category": "Electronics",
            "description": "White Apple 65W USB-C power adapter left plugged in under a lecture hall desk.",
            "image_urls": [imgs["charger_found"]],
            "location_id": "classroom_block",
            "location_name": "Academic Classroom Block A",
            "location_detail": "Room 108",
            "found_at": now - timedelta(hours=16),
            "distinctive_characteristics": "Violet velcro cable wrap and small sharpie mark near prongs",
            "color": "White",
            "brand": "Apple",
            "storage_location": "Classroom Block A Janitorial Office",
            "finder_contact": "elena.rostova@findly.edu",
        },
        {
            "user_id": maya.id,
            "title": "Navy Backpack Found in Auditorium",
            "category": "Bags",
            "description": "Navy blue North Face backpack left beside an aisle seat after the evening keynote.",
            "image_urls": [imgs["bag_found"]],
            "location_id": "auditorium",
            "location_name": "Grand Auditorium",
            "location_detail": "Main aisle Row F",
            "found_at": now - timedelta(days=2),
            "distinctive_characteristics": "Robotics club gear enamel pin on front pocket and scientific calculator inside",
            "color": "Navy",
            "brand": "North Face",
            "storage_location": "Grand Auditorium Front Desk",
            "finder_contact": "maya.patel@findly.edu",
        },
        {
            "user_id": alex.id,
            "title": "Teal HydroFlask Water Bottle",
            "category": "Accessories",
            "description": "Insulated teal stainless steel bottle found near the east bleachers at the sports ground.",
            "image_urls": [imgs["bottle_found"]],
            "location_id": "sports_ground",
            "location_name": "University Sports Ground",
            "location_detail": "Bleachers section",
            "found_at": now - timedelta(days=4, hours=21),
            "distinctive_characteristics": "Yosemite National Park sticker near bottom",
            "color": "Teal",
            "brand": "HydroFlask",
            "storage_location": "Athletics Equipment Counter",
            "finder_contact": "alex.rivera@findly.edu",
        },
        {
            "user_id": alex.id,
            "title": "White Wireless Earbuds Case",
            "category": "Electronics",
            "description": "Apple AirPods Pro charging case discovered on Pod 7 desk in the 24/7 Study Hall.",
            "image_urls": [imgs["earbuds_found"]],
            "location_id": "study_hall",
            "location_name": "24/7 Study Hall",
            "location_detail": "Pod 7 desk",
            "found_at": now - timedelta(days=5, hours=20),
            "distinctive_characteristics": "Constellation icon engraved on front lid and foam ear tips",
            "color": "White",
            "brand": "Apple",
            "storage_location": "Campus Lost & Found Central Desk",
            "finder_contact": "alex.rivera@findly.edu",
        },
        {
            "user_id": elena.id,
            "title": "Red Moleskine Notebook",
            "category": "Books",
            "description": "Red hardcover notebook with engineering notes found in Classroom Block A.",
            "image_urls": [imgs["notebook_found"]],
            "location_id": "classroom_block",
            "location_name": "Academic Classroom Block A",
            "location_detail": "Room 212 podium",
            "found_at": now - timedelta(days=1, hours=5),
            "distinctive_characteristics": "Green sticky bookmark on page 14 labeled Fluid Mechanics Exam",
            "color": "Red",
            "brand": "Moleskine",
            "storage_location": "Classroom Block A Reception",
            "finder_contact": "elena.rostova@findly.edu",
        },
        {
            "user_id": maya.id,
            "title": "Silver Keychain with Brass Tag",
            "category": "Keys",
            "description": "Three silver keys on a brass ring found near the west bike rack at North Parking.",
            "image_urls": [imgs["keys_found"]],
            "location_id": "parking_area",
            "location_name": "North Parking Area",
            "location_detail": "West Bike Rack",
            "found_at": now - timedelta(days=2, hours=3),
            "distinctive_characteristics": "Brass tag stamped 204-B with small blue LED flashlight",
            "color": "Silver",
            "brand": "Yale",
            "storage_location": "Campus Security Gatehouse",
            "finder_contact": "maya.patel@findly.edu",
        },
    ]

    found_records: list[FoundItem] = []
    for spec in found_specs:
        item = FoundItem(**spec, status="open")
        db.add(item)
        found_records.append(item)
    db.commit()
    for item in found_records:
        db.refresh(item)

    # 4. Run real 5-Agent Orchestrator across all seeded reports to generate real scores & explanations!
    for lost in lost_records:
        orchestrator.process_lost_submission(db, lost)
    for found in found_records:
        orchestrator.process_found_submission(db, found)

    # 5. Create realistic Claim workflows (3 Pending Claims + 3 Successful Recoveries)
    verifier = OwnershipVerificationAgent()
    coordinator = RecoveryCoordinatorAgent()

    def _find_match(lost_idx: int, found_idx: int) -> MatchRecord | None:
        return (
            db.query(MatchRecord)
            .filter(
                MatchRecord.lost_item_id == lost_records[lost_idx].id,
                MatchRecord.found_item_id == found_records[found_idx].id,
            )
            .first()
        )

    # 3 Successful Recoveries: Student ID (idx 2), Water Bottle (idx 5), Earbuds (idx 6)
    recovery_scenarios = [
        (2, 2, elena, "Biology Society hologram sticker on the back; name Elena Rostova", "Campus ID White", "Lab 204 corridor around 2 PM", "Science Building Reception"),
        (5, 5, elena, "Yosemite National Park decal near the bottom of the teal bottle", "HydroFlask Teal", "East bleachers after track practice", "Athletics Equipment Counter"),
        (6, 6, maya, "Constellation icon laser engraved on front lid with foam ear tips", "Apple AirPods Pro White", "Pod 7 desk in 24/7 Study Hall", "Campus Lost & Found Central Desk"),
    ]

    for l_idx, f_idx, claimant, ans1, ans2, ans3, handover_loc in recovery_scenarios:
        m = _find_match(l_idx, f_idx)
        if not m:
            continue
        qs = verifier.generate_questions(m)
        ans_list = [
            {"id": qs[0]["id"], "question": qs[0]["question"], "answer": ans1},
            {"id": qs[1]["id"], "question": qs[1]["question"], "answer": ans2},
            {"id": qs[2]["id"], "question": qs[2]["question"], "answer": ans3},
        ]
        eval_res = verifier.evaluate_answers(qs, ans_list, m)
        c = Claim(
            match_id=m.id,
            claimant_id=claimant.id,
            verification_questions=qs,
            verification_answers=ans_list,
            ai_verification_score=eval_res["ai_verification_score"],
            flagged_suspicious=eval_res["flagged_suspicious"],
            flag_reason=eval_res["flag_reason"],
            ai_verification_notes=eval_res["ai_verification_notes"],
        )
        db.add(c)
        db.flush()
        coordinator.apply_admin_decision(
            db,
            claim=c,
            admin=admin,
            decision="approve",
            admin_notes="Verified against private finder details.",
            handover_location=handover_loc,
        )
        coordinator.apply_admin_decision(
            db,
            claim=c,
            admin=admin,
            decision="recover",
            admin_notes="Owner picked up item with campus ID.",
            handover_location=handover_loc,
        )

    # 3 Pending Claims across stages:
    # Pending 1: Blue Wallet (idx 1) -> Awaiting Admin Review (ready for Admin to approve!)
    m_wallet = _find_match(1, 1)
    if m_wallet:
        qs = verifier.generate_questions(m_wallet)
        ans_list = [
            {"id": qs[0]["id"], "question": qs[0]["question"], "answer": "Embossed initials MP inside flap and a blue metro transit card"},
            {"id": qs[1]["id"], "question": qs[1]["question"], "answer": "Fossil navy blue leather wallet"},
            {"id": qs[2]["id"], "question": qs[2]["question"], "answer": "Cafeteria outdoor patio tables around lunch"},
        ]
        ev = verifier.evaluate_answers(qs, ans_list, m_wallet)
        c_wallet = Claim(
            match_id=m_wallet.id,
            claimant_id=maya.id,
            verification_questions=qs,
            verification_answers=ans_list,
            ai_verification_score=ev["ai_verification_score"],
            flagged_suspicious=ev["flagged_suspicious"],
            flag_reason=ev["flag_reason"],
            ai_verification_notes=ev["ai_verification_notes"],
        )
        db.add(c_wallet)
        db.flush()
        coordinator.handle_claim_submitted(db, c_wallet)

    # Pending 2: Navy Backpack (idx 4) -> Awaiting Admin Review (Flagged for suspicious/partial mismatch demo!)
    m_bag = _find_match(4, 4)
    if m_bag:
        qs = verifier.generate_questions(m_bag)
        ans_list = [
            {"id": qs[0]["id"], "question": qs[0]["question"], "answer": "Just a regular zipper pocket with pens"},
            {"id": qs[1]["id"], "question": qs[1]["question"], "answer": "North Face navy backpack"},
            {"id": qs[2]["id"], "question": qs[2]["question"], "answer": "Grand Auditorium row F"},
        ]
        ev = verifier.evaluate_answers(qs, ans_list, m_bag)
        c_bag = Claim(
            match_id=m_bag.id,
            claimant_id=alex.id,
            verification_questions=qs,
            verification_answers=ans_list,
            ai_verification_score=ev["ai_verification_score"],
            flagged_suspicious=True,
            flag_reason=ev["flag_reason"] or "Missing mention of distinctive robotics enamel pin inside finder report",
            ai_verification_notes=ev["ai_verification_notes"],
        )
        db.add(c_bag)
        db.flush()
        coordinator.handle_claim_submitted(db, c_bag)

    # Pending 3: Silver Keys (idx 8) -> Approved & Recovery Scheduled!
    m_keys = _find_match(8, 8)
    if m_keys:
        qs = verifier.generate_questions(m_keys)
        ans_list = [
            {"id": qs[0]["id"], "question": qs[0]["question"], "answer": "Brass tag stamped 204-B and a mini blue LED keychain flashlight"},
            {"id": qs[1]["id"], "question": qs[1]["question"], "answer": "Yale silver keys on brass ring"},
            {"id": qs[2]["id"], "question": qs[2]["question"], "answer": "North Parking west bike rack"},
        ]
        ev = verifier.evaluate_answers(qs, ans_list, m_keys)
        c_keys = Claim(
            match_id=m_keys.id,
            claimant_id=elena.id,
            verification_questions=qs,
            verification_answers=ans_list,
            ai_verification_score=ev["ai_verification_score"],
            flagged_suspicious=False,
            flag_reason="",
            ai_verification_notes=ev["ai_verification_notes"],
        )
        db.add(c_keys)
        db.flush()
        coordinator.apply_admin_decision(
            db,
            claim=c_keys,
            admin=admin,
            decision="schedule",
            admin_notes="Verified brass tag number 204-B.",
            handover_location="Campus Security Gatehouse",
            handover_time="Tomorrow, 11:30 AM",
        )

    db.commit()
