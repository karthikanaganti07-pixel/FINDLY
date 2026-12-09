"""Privacy-preserving serializers for FINDLY API responses."""

from typing import Optional
from .models import Claim, FoundItem, LostItem, MatchRecord, User
from .agents.verification_agent import OwnershipVerificationAgent

_verifier = OwnershipVerificationAgent()


def serialize_lost_item(item: LostItem, viewer: Optional[User]) -> dict:
    is_privileged = bool(viewer and (viewer.role == "admin" or viewer.id == item.user_id))
    return {
        "id": item.id,
        "user_id": item.user_id,
        "reporter_name": item.user.name if (is_privileged and item.user) else "Campus Member",
        "title": item.title,
        "category": item.category,
        "description": item.description,
        "image_urls": item.image_urls or [],
        "location_id": item.location_id,
        "location_name": item.location_name,
        "location_detail": item.location_detail if is_privileged else "",
        "lost_at": item.lost_at,
        "distinctive_features": item.distinctive_features if is_privileged else "",
        "color": item.color,
        "brand": item.brand,
        "identifying_characteristics": item.identifying_characteristics if is_privileged else None,
        "contact_preference": item.contact_preference if is_privileged else None,
        "status": item.status,
        "intake_metadata": item.intake_metadata or {},
        "image_analysis": {
            k: v
            for k, v in (item.image_analysis or {}).items()
            if k not in {"rgb_histogram", "dhash"}
        },
        "created_at": item.created_at,
        "updated_at": item.updated_at,
    }


def serialize_found_item(item: FoundItem, viewer: Optional[User], allow_handover: bool = False) -> dict:
    is_privileged = bool(viewer and (viewer.role == "admin" or viewer.id == item.user_id))
    return {
        "id": item.id,
        "user_id": item.user_id,
        "reporter_name": item.user.name if (is_privileged and item.user) else "Verified Finder",
        "title": item.title,
        "category": item.category,
        "description": item.description,
        "image_urls": item.image_urls or [],
        "location_id": item.location_id,
        "location_name": item.location_name,
        "location_detail": item.location_detail if is_privileged else "",
        "found_at": item.found_at,
        # NEVER expose finder's private verification characteristics to non-privileged users
        "distinctive_characteristics": item.distinctive_characteristics if is_privileged else None,
        "color": item.color,
        "brand": item.brand,
        "storage_location": item.storage_location if (is_privileged or allow_handover) else "Protected (Released upon verification)",
        "finder_contact": item.finder_contact if is_privileged else None,
        "status": item.status,
        "intake_metadata": item.intake_metadata or {},
        "image_analysis": {
            k: v
            for k, v in (item.image_analysis or {}).items()
            if k not in {"rgb_histogram", "dhash"}
        },
        "created_at": item.created_at,
        "updated_at": item.updated_at,
    }


def serialize_match(match: MatchRecord, viewer: Optional[User]) -> dict:
    claims = sorted(match.claims or [], key=lambda c: c.created_at, reverse=True)
    active_claim = claims[0] if claims else None
    allow_handover = bool(
        active_claim
        and viewer
        and active_claim.claimant_id == viewer.id
        and active_claim.status in {"Approved", "Recovery Scheduled", "Recovered"}
    )
    return {
        "id": match.id,
        "lost_item_id": match.lost_item_id,
        "found_item_id": match.found_item_id,
        "confidence_score": match.confidence_score,
        "score_breakdown": match.score_breakdown or {},
        "matching_factors": match.matching_factors or [],
        "status": match.status,
        "is_duplicate": match.is_duplicate,
        "created_at": match.created_at,
        "updated_at": match.updated_at,
        "lost_item": serialize_lost_item(match.lost_item, viewer),
        "found_item": serialize_found_item(match.found_item, viewer, allow_handover=allow_handover),
        "active_claim_id": active_claim.id if active_claim else None,
        "active_claim_status": active_claim.status if active_claim else None,
    }


def serialize_claim(claim: Claim, viewer: Optional[User], include_match: bool = True) -> dict:
    is_admin = bool(viewer and viewer.role == "admin")
    questions = claim.verification_questions or []
    if not is_admin:
        questions = _verifier.sanitize_questions_for_claimant(questions)

    return {
        "id": claim.id,
        "match_id": claim.match_id,
        "claimant_id": claim.claimant_id,
        "claimant_name": claim.claimant.name if claim.claimant else "Claimant",
        "status": claim.status,
        "verification_questions": questions,
        "verification_answers": claim.verification_answers or [],
        "ai_verification_score": claim.ai_verification_score if is_admin else 0.0,
        "ai_verification_notes": claim.ai_verification_notes if is_admin else "Submitted for Administrator Review",
        "flagged_suspicious": claim.flagged_suspicious if is_admin else False,
        "flag_reason": claim.flag_reason if is_admin else "",
        "admin_notes": claim.admin_notes or "",
        "handover_location": claim.handover_location or "",
        "handover_time": claim.handover_time or "",
        "handover_instructions": claim.handover_instructions or "",
        "handover_code": claim.handover_code or "",
        "created_at": claim.created_at,
        "updated_at": claim.updated_at,
        "match": serialize_match(claim.match, viewer) if (include_match and claim.match) else None,
    }
