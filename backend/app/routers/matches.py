from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AgentActivityLog, FoundItem, LostItem, MatchRecord, User
from ..security import get_current_user, get_optional_user
from ..serializers import serialize_match

router = APIRouter(prefix="/api/matches", tags=["AI Matches"])


@router.get("")
def list_matches(
    q: str = "",
    category: str = "",
    status_filter: str = "",
    min_confidence: float = 0.0,
    scope: str = "accessible",  # 'mine' or 'accessible'
    viewer: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = db.query(MatchRecord).filter(MatchRecord.is_duplicate == False)  # noqa: E712

    if scope == "mine":
        if not viewer:
            raise HTTPException(status_code=401, detail="Authentication required.")
        query = query.join(LostItem, MatchRecord.lost_item_id == LostItem.id).join(
            FoundItem, MatchRecord.found_item_id == FoundItem.id
        ).filter(
            or_(LostItem.user_id == viewer.id, FoundItem.user_id == viewer.id)
        )

    if status_filter:
        query = query.filter(MatchRecord.status == status_filter)
    if min_confidence > 0:
        query = query.filter(MatchRecord.confidence_score >= min_confidence)

    matches = query.order_by(MatchRecord.confidence_score.desc()).all()

    filtered: list[MatchRecord] = []
    q_low = q.strip().lower()
    for m in matches:
        if category and m.lost_item.category != category and m.found_item.category != category:
            continue
        if q_low:
            haystack = " ".join(
                [
                    m.lost_item.title,
                    m.lost_item.description,
                    m.lost_item.location_name,
                    m.found_item.title,
                    m.found_item.description,
                    m.found_item.location_name,
                    " ".join(m.matching_factors or []),
                ]
            ).lower()
            if q_low not in haystack:
                continue
        filtered.append(m)

    return [serialize_match(m, viewer) for m in filtered]


@router.get("/{match_id}")
def get_match_detail(
    match_id: int,
    viewer: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    match = db.query(MatchRecord).filter(MatchRecord.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match record not found.")

    logs = (
        db.query(AgentActivityLog)
        .filter(
            or_(
                (AgentActivityLog.entity_type == "lost") & (AgentActivityLog.entity_id == match.lost_item_id),
                (AgentActivityLog.entity_type == "found") & (AgentActivityLog.entity_id == match.found_item_id),
            )
        )
        .order_by(AgentActivityLog.step_order.asc(), AgentActivityLog.created_at.asc())
        .all()
    )

    return {
        "match": serialize_match(match, viewer),
        "agent_timeline": [
            {
                "id": l.id,
                "entity_type": l.entity_type,
                "agent_name": l.agent_name,
                "step_order": l.step_order,
                "action": l.action,
                "summary": l.summary,
                "details": l.details,
                "created_at": l.created_at,
            }
            for l in logs
        ],
    }


@router.post("/{match_id}/dismiss")
def dismiss_match(
    match_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    match = db.query(MatchRecord).filter(MatchRecord.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found.")
    is_involved = current_user.id in {match.lost_item.user_id, match.found_item.user_id}
    if current_user.role != "admin" and not is_involved:
        raise HTTPException(status_code=403, detail="Not authorized to dismiss this match.")
    match.is_duplicate = True
    match.status = "Dismissed"
    db.commit()
    return {"message": "Match dismissed."}
