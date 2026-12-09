"""AGENT 3 — MATCHMAKING AGENT.

Responsibilities:
- Compare eligible lost and found records
- Calculate configurable weighted match score:
  1. Image similarity (default 30%)
  2. Semantic description similarity (default 25%)
  3. Category & attributes (default 20%)
  4. Location proximity (default 15%)
  5. Time proximity (default 10%)
- Rank potential matches
- Deduplicate match records
- Store match explanations
- Never claim a match score is proof of ownership
"""

import math
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy.orm import Session

from ..campus_locations import compute_location_proximity
from ..config import settings
from ..models import FoundItem, LostItem, MatchRecord, SystemConfig
from .image_agent import ImageIntelligenceAgent
from .intake_agent import tokenize_and_normalize


def get_active_weights(db: Session) -> dict[str, float]:
    cfg = db.query(SystemConfig).filter(SystemConfig.key == "match_weights").first()
    if cfg and isinstance(cfg.value, dict):
        merged = {**settings.DEFAULT_WEIGHTS, **cfg.value}
        total = sum(merged.values()) or 1.0
        return {k: round(v / total, 4) for k, v in merged.items()}
    return dict(settings.DEFAULT_WEIGHTS)


def _jaccard_and_cosine_text(tokens_a: list[str], tokens_b: list[str]) -> float:
    if not tokens_a or not tokens_b:
        return 0.0
    set_a, set_b = set(tokens_a), set(tokens_b)
    inter = set_a & set_b
    union = set_a | set_b
    jaccard = len(inter) / max(1, len(union))

    # Overlap coefficient helps when one description is concise and the other detailed
    overlap = len(inter) / max(1, min(len(set_a), len(set_b)))

    # Substring stem partial credit (e.g., 'samsung' vs 'samsungs', 'hydroflask' vs 'flask')
    partial_hits = 0.0
    for ta in set_a:
        if ta in set_b:
            continue
        if any((len(ta) >= 4 and len(tb) >= 4 and (ta in tb or tb in ta)) for tb in set_b):
            partial_hits += 0.5
    partial_bonus = min(0.25, partial_hits / max(1, min(len(set_a), len(set_b))))

    return min(1.0, round(0.45 * jaccard + 0.45 * overlap + 0.10 * partial_bonus, 4))


def _compute_category_attr_score(lost: LostItem, found: FoundItem) -> tuple[float, list[str]]:
    reasons: list[str] = []
    cat_score = 1.0 if lost.category.lower() == found.category.lower() else 0.15
    if cat_score == 1.0:
        reasons.append(f"Matching category ({lost.category})")

    lost_color = (lost.color or "").strip().lower()
    found_color = (found.color or "").strip().lower()
    if not lost_color:
        lost_colors = lost.intake_metadata.get("extracted_colors") or []
        lost_color = lost_colors[0] if lost_colors else ""
    if not found_color:
        found_colors = found.intake_metadata.get("extracted_colors") or []
        found_color = found_colors[0] if found_colors else ""

    if lost_color and found_color:
        if lost_color == found_color or lost_color in found_color or found_color in lost_color:
            color_score = 1.0
            reasons.append(f"Similar color ({lost_color})")
        else:
            color_score = 0.1
    else:
        color_score = 0.5

    lost_brand = (lost.brand or "").strip().lower()
    found_brand = (found.brand or "").strip().lower()
    if not lost_brand:
        lb = lost.intake_metadata.get("extracted_brands") or []
        lost_brand = lb[0] if lb else ""
    if not found_brand:
        fb = found.intake_metadata.get("extracted_brands") or []
        found_brand = fb[0] if fb else ""

    if lost_brand and found_brand:
        if lost_brand == found_brand or lost_brand in found_brand or found_brand in lost_brand:
            brand_score = 1.0
            reasons.append(f"Matching brand/model ({lost_brand.title()})")
        else:
            brand_score = 0.05
    else:
        brand_score = 0.5

    combined = round(0.45 * cat_score + 0.30 * color_score + 0.25 * brand_score, 4)
    return combined, reasons


def _compute_time_proximity(lost_at: datetime, found_at: datetime) -> tuple[float, str]:
    if lost_at.tzinfo is None:
        lost_at = lost_at.replace(tzinfo=timezone.utc)
    if found_at.tzinfo is None:
        found_at = found_at.replace(tzinfo=timezone.utc)

    diff_hours = (found_at - lost_at).total_seconds() / 3600.0
    # Found slightly before lost (minor user clock/estimate mistake) penalized lightly up to 6h
    if diff_hours < -12:
        return 0.15, "Found timestamp predates reported loss by >12h"
    abs_hours = abs(diff_hours)
    if abs_hours <= 6:
        return 1.0, "Compatible timestamps (within 6 hours)"
    if abs_hours <= 24:
        return 0.88, "Same-day / 24h compatible timestamps"
    if abs_hours <= 72:
        return 0.68, "Found within 3 days of loss"
    if abs_hours <= 168:
        return 0.45, "Found within 7 days of loss"
    score = max(0.1, round(math.exp(-abs_hours / 360.0), 4))
    return score, f"Time gap of {int(abs_hours // 24)} days"


class MatchmakingAgent:
    """Calculates weighted multi-factor match scores and stores ranked MatchRecords."""

    name = "Matchmaking Agent"
    MIN_THRESHOLD = 42.0  # Minimum confidence (%) to create a Potential Match

    def __init__(self) -> None:
        self.image_agent = ImageIntelligenceAgent()

    def score_pair(
        self,
        lost: LostItem,
        found: FoundItem,
        weights: dict[str, float],
        gemini_semantic_fn: Optional[Any] = None,
    ) -> dict[str, Any]:
        # 1. Image similarity
        img_score, img_reason = self.image_agent.compare_images(
            lost.image_analysis or {},
            found.image_analysis or {},
        )

        # 2. Description semantic similarity
        lost_tokens = tokenize_and_normalize(f"{lost.title} {lost.description} {lost.distinctive_features}")
        found_tokens = tokenize_and_normalize(f"{found.title} {found.description}")
        text_score = _jaccard_and_cosine_text(lost_tokens, found_tokens)
        if gemini_semantic_fn and text_score >= 0.25:
            ai_boost = gemini_semantic_fn(lost, found)
            if ai_boost is not None:
                text_score = round(0.5 * text_score + 0.5 * ai_boost, 4)

        # 3. Category & attributes
        cat_attr_score, attr_reasons = _compute_category_attr_score(lost, found)

        # 4. Location proximity
        loc_score, loc_reason = compute_location_proximity(
            lost.location_name,
            lost.location_id,
            found.location_name,
            found.location_id,
        )

        # 5. Time proximity
        time_score, time_reason = _compute_time_proximity(lost.lost_at, found.found_at)

        # Weighted sum -> percentage 0..100
        weighted = (
            weights["image_similarity"] * img_score
            + weights["description_similarity"] * text_score
            + weights["category_attributes"] * cat_attr_score
            + weights["location_proximity"] * loc_score
            + weights["time_proximity"] * time_score
        )
        confidence_pct = round(min(99.0, max(1.0, weighted * 100.0)), 1)

        factors: list[str] = []
        if img_score >= 0.60:
            factors.append(img_reason)
        factors.extend(attr_reasons)
        if text_score >= 0.40:
            factors.append(f"Strong description similarity ({int(text_score * 100)}%)")
        elif text_score >= 0.22:
            factors.append(f"Partial description keyword overlap ({int(text_score * 100)}%)")
        if loc_score >= 0.55:
            factors.append(loc_reason)
        if time_score >= 0.60:
            factors.append(time_reason)

        if not factors:
            factors.append("Partial attribute alignment across campus reports")

        breakdown = {
            "image_similarity": {"score": round(img_score * 100, 1), "weight": round(weights["image_similarity"] * 100, 1), "reason": img_reason},
            "description_similarity": {"score": round(text_score * 100, 1), "weight": round(weights["description_similarity"] * 100, 1)},
            "category_attributes": {"score": round(cat_attr_score * 100, 1), "weight": round(weights["category_attributes"] * 100, 1)},
            "location_proximity": {"score": round(loc_score * 100, 1), "weight": round(weights["location_proximity"] * 100, 1), "reason": loc_reason},
            "time_proximity": {"score": round(time_score * 100, 1), "weight": round(weights["time_proximity"] * 100, 1), "reason": time_reason},
            "disclaimer": "AI recommendation only — private ownership verification is required before item release.",
        }

        return {
            "confidence_score": confidence_pct,
            "score_breakdown": breakdown,
            "matching_factors": factors,
        }

    def match_lost_item(self, db: Session, lost: LostItem) -> list[MatchRecord]:
        weights = get_active_weights(db)
        candidates = (
            db.query(FoundItem)
            .filter(FoundItem.status.in_(["open", "matched", "claim_pending"]))
            .all()
        )
        results: list[MatchRecord] = []
        for found in candidates:
            # Skip cross-category mismatches unless score is exceptionally high
            scored = self.score_pair(lost, found, weights)
            if lost.category != found.category and scored["confidence_score"] < 62.0:
                continue
            if scored["confidence_score"] < self.MIN_THRESHOLD:
                continue
            existing = (
                db.query(MatchRecord)
                .filter(MatchRecord.lost_item_id == lost.id, MatchRecord.found_item_id == found.id)
                .first()
            )
            if existing:
                if existing.status == "Potential Match":
                    existing.confidence_score = scored["confidence_score"]
                    existing.score_breakdown = scored["score_breakdown"]
                    existing.matching_factors = scored["matching_factors"]
                results.append(existing)
            else:
                rec = MatchRecord(
                    lost_item_id=lost.id,
                    found_item_id=found.id,
                    confidence_score=scored["confidence_score"],
                    score_breakdown=scored["score_breakdown"],
                    matching_factors=scored["matching_factors"],
                    status="Potential Match",
                )
                db.add(rec)
                db.flush()
                results.append(rec)

        if results and lost.status == "open":
            lost.status = "matched"
        results.sort(key=lambda m: m.confidence_score, reverse=True)
        return results

    def match_found_item(self, db: Session, found: FoundItem) -> list[MatchRecord]:
        weights = get_active_weights(db)
        candidates = (
            db.query(LostItem)
            .filter(LostItem.status.in_(["open", "matched", "claim_pending"]))
            .all()
        )
        results: list[MatchRecord] = []
        for lost in candidates:
            scored = self.score_pair(lost, found, weights)
            if lost.category != found.category and scored["confidence_score"] < 62.0:
                continue
            if scored["confidence_score"] < self.MIN_THRESHOLD:
                continue
            existing = (
                db.query(MatchRecord)
                .filter(MatchRecord.lost_item_id == lost.id, MatchRecord.found_item_id == found.id)
                .first()
            )
            if existing:
                if existing.status == "Potential Match":
                    existing.confidence_score = scored["confidence_score"]
                    existing.score_breakdown = scored["score_breakdown"]
                    existing.matching_factors = scored["matching_factors"]
                results.append(existing)
            else:
                rec = MatchRecord(
                    lost_item_id=lost.id,
                    found_item_id=found.id,
                    confidence_score=scored["confidence_score"],
                    score_breakdown=scored["score_breakdown"],
                    matching_factors=scored["matching_factors"],
                    status="Potential Match",
                )
                db.add(rec)
                db.flush()
                results.append(rec)

        if results and found.status == "open":
            found.status = "matched"
        results.sort(key=lambda m: m.confidence_score, reverse=True)
        return results
