"""AGENT 2 — IMAGE INTELLIGENCE AGENT.

Responsibilities:
- Analyze uploaded images
- Identify general object category and visible attributes (color, brightness, aspect ratio)
- Compare images using perceptual dHash + color histograms (offline CV fallback)
- Optionally use Gemini Vision API when GEMINI_API_KEY is configured
- Never claim an offline CV fallback is a vision-language model
"""

import json
import math
from pathlib import Path
from typing import Any, Optional

from PIL import Image, ImageStat

from ..config import settings

COLOR_PALETTE_RGB = {
    "Black": (28, 28, 34),
    "White": (242, 244, 248),
    "Gray": (132, 138, 148),
    "Silver": (192, 198, 208),
    "Blue": (48, 98, 210),
    "Navy": (24, 42, 92),
    "Red": (206, 52, 56),
    "Green": (46, 152, 92),
    "Yellow": (235, 196, 48),
    "Orange": (232, 124, 42),
    "Purple": (124, 72, 212),
    "Pink": (224, 114, 164),
    "Brown": (126, 82, 52),
    "Beige": (212, 194, 162),
}


def _nearest_color_name(rgb: tuple[float, float, float]) -> str:
    r, g, b = rgb
    best_name = "Gray"
    best_dist = float("inf")
    for name, (pr, pg, pb) in COLOR_PALETTE_RGB.items():
        d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2
        if d < best_dist:
            best_dist = d
            best_name = name
    return best_name


def _compute_dhash(img: Image.Image, hash_size: int = 8) -> str:
    resized = img.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
    pixels = list(resized.get_flattened_data() if hasattr(resized, "get_flattened_data") else resized.getdata())
    bits = []
    for row in range(hash_size):
        offset = row * (hash_size + 1)
        for col in range(hash_size):
            bits.append("1" if pixels[offset + col] > pixels[offset + col + 1] else "0")
    return "".join(bits)


def _compute_rgb_histogram(img: Image.Image, bins: int = 8) -> list[float]:
    small = img.convert("RGB").resize((64, 64), Image.Resampling.BILINEAR)
    hist = small.histogram()
    # hist has 256*3 values; downsample into `bins` per channel
    step = 256 // bins
    vec: list[float] = []
    for ch in range(3):
        ch_start = ch * 256
        for b in range(bins):
            s = sum(hist[ch_start + b * step : ch_start + (b + 1) * step])
            vec.append(float(s))
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 5) for v in vec]


def _extract_dominant_foreground_rgb(img: Image.Image) -> tuple[float, float, float]:
    """Sample center region to emphasize object over studio/table background."""
    w, h = img.size
    left, top = int(w * 0.2), int(h * 0.2)
    right, bottom = max(left + 1, int(w * 0.8)), max(top + 1, int(h * 0.8))
    crop = img.convert("RGB").crop((left, top, right, bottom))
    stat = ImageStat.Stat(crop)
    return tuple(stat.mean[:3])  # type: ignore[return-value]


class ImageIntelligenceAgent:
    """Analyzes item photos with Gemini Vision (if configured) + Pillow perceptual CV fallback."""

    name = "Image Intelligence Agent"

    def _resolve_disk_path(self, image_url: str) -> Optional[Path]:
        if not image_url:
            return None
        cleaned = image_url.lstrip("/")
        if cleaned.startswith("uploads/"):
            rel = cleaned[len("uploads/") :]
            if rel.startswith("demo/"):
                demo_file = settings.DEMO_UPLOAD_DIR / rel[len("demo/") :]
                if demo_file.exists() and demo_file.is_file():
                    return demo_file
            p = settings.UPLOAD_DIR / rel
            if p.exists() and p.is_file():
                return p
            # Re-hydrate from persistent DB image store if container disk was reset
            try:
                from ..database import SessionLocal
                from ..models import StoredImage

                db = SessionLocal()
                try:
                    stored = db.query(StoredImage).filter(StoredImage.filename == rel).first()
                    if stored:
                        p.parent.mkdir(parents=True, exist_ok=True)
                        p.write_bytes(stored.data)
                        return p
                finally:
                    db.close()
            except Exception:
                return None
        return None

    def _try_gemini_vision(self, image_path: Path, title_hint: str, category_hint: str) -> Optional[dict[str, Any]]:
        if not settings.GEMINI_API_KEY:
            return None
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            img_bytes = image_path.read_bytes()
            suffix = image_path.suffix.lower()
            mime = "image/png" if suffix == ".png" else "image/webp" if suffix == ".webp" else "image/jpeg"
            prompt = (
                "Analyze this lost/found item photograph for a campus lost-and-found platform. "
                "Return ONLY valid JSON with keys: object_type (string), suggested_category "
                "(one of Electronics, ID Cards, Wallets, Bags, Books, Clothing, Accessories, Keys, Other), "
                "dominant_colors (array of strings), visible_attributes (array of short strings), "
                "visual_summary (1 concise sentence). "
                f"Context hint: {title_hint} ({category_hint})."
            )
            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=[
                    types.Part.from_bytes(data=img_bytes, mime_type=mime),
                    prompt,
                ],
            )
            raw_text = (response.text or "").strip()
            if raw_text.startswith("```"):
                raw_text = raw_text.strip("`").replace("json\n", "", 1).strip()
            parsed = json.loads(raw_text)
            parsed["provider"] = f"gemini-vision ({settings.GEMINI_MODEL})"
            return parsed
        except Exception:
            return None

    def analyze_images(
        self,
        image_urls: list[str],
        category_hint: str = "",
        title_hint: str = "",
    ) -> dict[str, Any]:
        if not image_urls:
            return {
                "has_images": False,
                "analyzer_mode": "no-image-metadata-only",
                "provider_label": "No image provided",
                "dominant_color": "",
                "detected_colors": [],
                "suggested_category": category_hint or "Other",
                "visible_attributes": [],
                "visual_summary": "No photograph uploaded; matching relies on text, attributes, location, and time.",
                "dhash": "",
                "rgb_histogram": [],
            }

        first_path = self._resolve_disk_path(image_urls[0])
        if not first_path:
            return {
                "has_images": False,
                "analyzer_mode": "image-path-unavailable",
                "provider_label": "Unavailable image file",
                "dominant_color": "",
                "detected_colors": [],
                "suggested_category": category_hint or "Other",
                "visible_attributes": [],
                "visual_summary": "Uploaded image path could not be read from local storage.",
                "dhash": "",
                "rgb_histogram": [],
            }

        with Image.open(first_path) as img:
            width, height = img.size
            fg_rgb = _extract_dominant_foreground_rgb(img)
            dominant_color = _nearest_color_name(fg_rgb)
            full_stat = ImageStat.Stat(img.convert("RGB"))
            bg_color = _nearest_color_name(tuple(full_stat.mean[:3]))  # type: ignore[arg-type]
            dhash = _compute_dhash(img)
            histogram = _compute_rgb_histogram(img)

            aspect = round(width / max(1, height), 2)
            orientation = "landscape" if aspect > 1.15 else "portrait" if aspect < 0.85 else "square"
            brightness = round(sum(fg_rgb) / (3 * 255.0), 2)
            tone = "dark-toned" if brightness < 0.35 else "light-toned" if brightness > 0.72 else "mid-toned"

        gemini_res = self._try_gemini_vision(first_path, title_hint, category_hint)
        if gemini_res:
            return {
                "has_images": True,
                "analyzer_mode": "gemini-vision",
                "provider_label": gemini_res.get("provider", "Gemini Vision"),
                "dominant_color": (gemini_res.get("dominant_colors") or [dominant_color])[0],
                "detected_colors": gemini_res.get("dominant_colors") or [dominant_color],
                "suggested_category": gemini_res.get("suggested_category") or category_hint or "Other",
                "object_type": gemini_res.get("object_type") or title_hint or category_hint,
                "visible_attributes": gemini_res.get("visible_attributes") or [tone, orientation],
                "visual_summary": gemini_res.get("visual_summary") or f"Visual analysis detected {dominant_color} item.",
                "dhash": dhash,
                "rgb_histogram": histogram,
                "dimensions": f"{width}x{height}",
            }

        detected_colors = [dominant_color]
        if bg_color != dominant_color:
            detected_colors.append(bg_color)

        attributes = [
            f"{tone} surface",
            f"{orientation} framing ({width}x{height})",
            f"foreground hue ~{dominant_color.lower()}",
        ]

        return {
            "has_images": True,
            "analyzer_mode": "offline-cv-fallback",
            "provider_label": "Offline CV Feature Extractor (dHash + RGB Histogram)",
            "dominant_color": dominant_color,
            "detected_colors": detected_colors,
            "suggested_category": category_hint or "Other",
            "object_type": f"{dominant_color} {category_hint or 'object'}",
            "visible_attributes": attributes,
            "visual_summary": (
                f"Offline CV extracted perceptual hash and {dominant_color.lower()} foreground profile "
                f"({tone}, {orientation})."
            ),
            "dhash": dhash,
            "rgb_histogram": histogram,
            "dimensions": f"{width}x{height}",
        }

    def compare_images(self, analysis_a: dict[str, Any], analysis_b: dict[str, Any]) -> tuple[float, str]:
        """Compare two image analyses returning (score in [0, 1], explanation)."""
        if not analysis_a.get("has_images") or not analysis_b.get("has_images"):
            # Fall back softly if one side lacks an image
            color_a = (analysis_a.get("dominant_color") or "").lower()
            color_b = (analysis_b.get("dominant_color") or "").lower()
            if color_a and color_b and color_a == color_b:
                return 0.55, f"Partial visual color clue ({color_a}); one report lacks an image"
            return 0.35, "One or both reports lack photographs (neutral image score applied)"

        hash_a = analysis_a.get("dhash") or ""
        hash_b = analysis_b.get("dhash") or ""
        hash_sim = 0.0
        if hash_a and hash_b and len(hash_a) == len(hash_b):
            matches = sum(1 for ca, cb in zip(hash_a, hash_b) if ca == cb)
            hash_sim = matches / len(hash_a)

        hist_a = analysis_a.get("rgb_histogram") or []
        hist_b = analysis_b.get("rgb_histogram") or []
        hist_sim = 0.0
        if hist_a and hist_b and len(hist_a) == len(hist_b):
            dot = sum(x * y for x, y in zip(hist_a, hist_b))
            hist_sim = max(0.0, min(1.0, dot))

        color_a = (analysis_a.get("dominant_color") or "").lower()
        color_b = (analysis_b.get("dominant_color") or "").lower()
        color_bonus = 1.0 if (color_a and color_a == color_b) else 0.35

        combined = round(0.45 * hash_sim + 0.40 * hist_sim + 0.15 * color_bonus, 4)
        combined = max(0.0, min(1.0, combined))

        if combined >= 0.78:
            reason = f"High visual similarity (color: {color_a or 'matched'}, perceptual structure aligned)"
        elif combined >= 0.55:
            reason = f"Moderate visual similarity (color profile & silhouette overlap)"
        else:
            reason = "Low visual similarity between uploaded photos"
        return combined, reason
