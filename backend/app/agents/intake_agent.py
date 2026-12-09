"""AGENT 1 — INTAKE AGENT.

Responsibilities:
- Process lost and found submissions
- Validate submitted information
- Normalize descriptions
- Extract relevant attributes (color, brand, object keywords, distinctive cues)
- Prepare structured item metadata
- Identify missing information
"""

import re
from typing import Any

KNOWN_COLORS = {
    "black", "white", "blue", "navy", "red", "green", "yellow", "silver",
    "gray", "grey", "gold", "pink", "purple", "violet", "brown", "tan",
    "orange", "beige", "teal", "maroon", "clear", "transparent", "matte",
}

KNOWN_BRANDS = {
    "apple", "iphone", "ipad", "macbook", "airpods", "samsung", "galaxy",
    "sony", "bose", "jbl", "dell", "hp", "lenovo", "asus", "anker", "logitech",
    "nike", "adidas", "puma", "hydroflask", "hydro flask", "yeti", "stanley",
    "coach", "fossil", "jansport", "north face", "herschel", "casio", "seiko",
    "ray-ban", "canon", "nikon", "nintendo", "moleskine", "muji", "beats",
}

STOPWORDS = {
    "a", "an", "the", "and", "or", "in", "on", "at", "near", "by", "with", "for",
    "to", "of", "my", "i", "it", "is", "was", "has", "have", "had", "very",
    "some", "this", "that", "from", "around", "about", "inside", "outside",
    "lost", "found", "item", "belonging", "please", "help", "left", "dropped",
}

SYNONYM_MAP = {
    "phone": "smartphone",
    "mobile": "smartphone",
    "cellphone": "smartphone",
    "cell": "smartphone",
    "handset": "smartphone",
    "earphones": "earbuds",
    "headphones": "earbuds",
    "buds": "earbuds",
    "airpod": "airpods",
    "earbud": "earbuds",
    "bag": "backpack",
    "rucksack": "backpack",
    "knapsack": "backpack",
    "satchel": "backpack",
    "purse": "wallet",
    "billfold": "wallet",
    "cardholder": "wallet",
    "id": "idcard",
    "badge": "idcard",
    "flask": "bottle",
    "tumbler": "bottle",
    "thermos": "bottle",
    "adapter": "charger",
    "cable": "charger",
    "powerbank": "charger",
    "journal": "notebook",
    "notepad": "notebook",
    "diary": "notebook",
    "spectacles": "glasses",
    "eyeglasses": "glasses",
    "sunglasses": "glasses",
    "keychain": "keys",
    "keyring": "keys",
}


def tokenize_and_normalize(text: str) -> list[str]:
    clean = re.sub(r"[^a-z0-9\s]", " ", (text or "").lower())
    tokens = []
    for raw in clean.split():
        if raw in STOPWORDS or len(raw) <= 1:
            continue
        norm = SYNONYM_MAP.get(raw, raw)
        if norm == "grey":
            norm = "gray"
        tokens.append(norm)
    return tokens


class IntakeAgent:
    """Normalizes lost/found reports, extracts structured metadata, and detects missing fields."""

    name = "Intake Agent"

    def process(
        self,
        *,
        report_type: str,
        title: str,
        category: str,
        description: str,
        color: str = "",
        brand: str = "",
        location_name: str = "",
        distinctive_text: str = "",
        image_count: int = 0,
    ) -> dict[str, Any]:
        combined_text = " ".join(filter(None, [title, description, color, brand, distinctive_text]))
        normalized_desc = re.sub(r"\s+", " ", (description or "").strip())
        tokens = tokenize_and_normalize(combined_text)
        unique_tokens = sorted(set(tokens))

        detected_colors = [c for c in KNOWN_COLORS if c in combined_text.lower()]
        if color.strip():
            c_low = color.strip().lower()
            if c_low == "grey":
                c_low = "gray"
            if c_low not in detected_colors:
                detected_colors.insert(0, c_low)

        detected_brands = [b for b in KNOWN_BRANDS if b in combined_text.lower()]
        if brand.strip():
            b_low = brand.strip().lower()
            if b_low not in detected_brands:
                detected_brands.insert(0, b_low)

        missing_info: list[str] = []
        if image_count == 0:
            missing_info.append("No photograph uploaded (visual confidence will be reduced)")
        if not color.strip() and not detected_colors:
            missing_info.append("Primary color not specified")
        if not brand.strip() and not detected_brands and category in {"Electronics", "Wallets", "Bags", "Accessories"}:
            missing_info.append("Brand/model not specified")
        if not distinctive_text.strip():
            missing_info.append("No distinctive/private verification detail provided")
        if len(normalized_desc) < 15:
            missing_info.append("Short description — more context improves matching")

        completeness_score = max(
            20,
            min(
                100,
                100
                - (20 if image_count == 0 else 0)
                - (10 if not detected_colors else 0)
                - (10 if not distinctive_text.strip() else 0)
                - (10 if len(normalized_desc) < 15 else 0),
            ),
        )

        return {
            "report_type": report_type,
            "normalized_title": re.sub(r"\s+", " ", title.strip()),
            "normalized_description": normalized_desc,
            "category": category,
            "extracted_colors": detected_colors,
            "extracted_brands": detected_brands,
            "semantic_tokens": unique_tokens,
            "location_summary": location_name,
            "missing_info": missing_info,
            "completeness_score": completeness_score,
        }
