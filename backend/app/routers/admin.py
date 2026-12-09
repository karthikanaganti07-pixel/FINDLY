from collections import Counter, defaultdict
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..agents.matchmaking_agent import MatchmakingAgent, get_active_weights
from ..agents.recovery_agent import RecoveryCoordinatorAgent
from ..database import get_db
from ..models import AgentActivityLog, Claim, FoundItem, LostItem, MatchRecord, SystemConfig, User
from ..schemas import AdminClaimDecision, UserOut, WeightsUpdate
from ..security import require_admin
from ..serializers import serialize_claim, serialize_found_item, serialize_lost_item, serialize_match

router = APIRouter(prefix="/api/admin", tags=["Administrator"])

coordinator = RecoveryCoordinatorAgent()
matchmaker = MatchmakingAgent()


@router.get("/overview")
def admin_overview(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total_users = db.query(User).count()
    lost_items = db.query(LostItem).all()
    found_items = db.query(FoundItem).all()
    matches = db.query(MatchRecord).filter(MatchRecord.is_duplicate == False).all()  # noqa: E712
    claims = db.query(Claim).all()

    pending_claims = [
        c for c in claims
        if c.status in {"Verification Pending", "Verification In Progress", "Awaiting Admin Review", "Approved", "Recovery Scheduled"}
    ]
    recovered_claims = [c for c in claims if c.status == "Recovered"]
    recovery_rate = round((len(recovered_claims) / max(1, len(lost_items))) * 100, 1)

    # Category distribution
    cat_counts: dict[str, dict[str, int]] = defaultdict(lambda: {"lost": 0, "found": 0})
    for item in lost_items:
        cat_counts[item.category]["lost"] += 1
    for item in found_items:
        cat_counts[item.category]["found"] += 1
    category_distribution = [
        {"category": cat, "lost": counts["lost"], "found": counts["found"], "total": counts["lost"] + counts["found"]}
        for cat, counts in sorted(cat_counts.items(), key=lambda x: x[1]["lost"] + x[1]["found"], reverse=True)
    ]

    # Reports over time (by date)
    date_counts: dict[str, dict[str, int]] = defaultdict(lambda: {"lost": 0, "found": 0})
    for item in lost_items:
        d = item.lost_at.strftime("%b %d")
        date_counts[d]["lost"] += 1
    for item in found_items:
        d = item.found_at.strftime("%b %d")
        date_counts[d]["found"] += 1
    reports_over_time = [
        {"date": d, "lost": c["lost"], "found": c["found"]}
        for d, c in list(sorted(date_counts.items()))[-10:]
    ]

    recent_logs = (
        db.query(AgentActivityLog)
        .order_by(AgentActivityLog.created_at.desc())
        .limit(15)
        .all()
    )

    return {
        "kpis": {
            "total_users": total_users,
            "total_lost": len(lost_items),
            "total_found": len(found_items),
            "potential_matches": len(matches),
            "pending_claims": len(pending_claims),
            "recovered_items": len(recovered_claims),
            "recovery_success_rate": min(100.0, recovery_rate),
            "flagged_claims": sum(1 for c in claims if c.flagged_suspicious and c.status != "Rejected"),
        },
        "category_distribution": category_distribution,
        "reports_over_time": reports_over_time,
        "weights": get_active_weights(db),
        "recent_activity": [
            {
                "id": l.id,
                "entity_type": l.entity_type,
                "entity_id": l.entity_id,
                "agent_name": l.agent_name,
                "action": l.action,
                "summary": l.summary,
                "created_at": l.created_at,
            }
            for l in recent_logs
        ],
    }


@router.get("/reports")
def admin_list_reports(
    report_type: str = "all",  # 'all', 'lost', 'found'
    category: str = "",
    status_filter: str = "",
    q: str = "",
    sort_by: str = "created_at",
    sort_dir: str = "desc",
    page: int = 1,
    page_size: int = 10,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = []
    if report_type in {"all", "lost"}:
        for item in db.query(LostItem).all():
            s = serialize_lost_item(item, admin)
            s["report_type"] = "lost"
            s["event_at"] = item.lost_at
            rows.append(s)
    if report_type in {"all", "found"}:
        for item in db.query(FoundItem).all():
            s = serialize_found_item(item, admin)
            s["report_type"] = "found"
            s["event_at"] = item.found_at
            rows.append(s)

    if category:
        rows = [r for r in rows if r["category"] == category]
    if status_filter:
        rows = [r for r in rows if r["status"] == status_filter]
    if q.strip():
        ql = q.strip().lower()
        rows = [
            r
            for r in rows
            if ql in f"{r['title']} {r['description']} {r['location_name']} {r['brand']} {r['color']}".lower()
        ]

    reverse = sort_dir.lower() != "asc"
    if sort_by == "title":
        rows.sort(key=lambda r: r["title"].lower(), reverse=reverse)
    elif sort_by == "category":
        rows.sort(key=lambda r: r["category"].lower(), reverse=reverse)
    elif sort_by == "status":
        rows.sort(key=lambda r: r["status"].lower(), reverse=reverse)
    else:
        rows.sort(key=lambda r: r["created_at"], reverse=reverse)

    total = len(rows)
    start = max(0, (page - 1) * page_size)
    end = start + page_size
    return {
        "items": rows[start:end],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/claims")
def admin_list_claims(
    status_filter: str = "",
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Claim)
    if status_filter:
        q = q.filter(Claim.status == status_filter)
    claims = q.order_by(Claim.updated_at.desc()).all()
    return [serialize_claim(c, admin) for c in claims]


@router.post("/claims/{claim_id}/decision")
def admin_decide_claim(
    claim_id: int,
    payload: AdminClaimDecision,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    claim = db.query(Claim).filter(Claim.id == claim_id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")

    coordinator.apply_admin_decision(
        db,
        claim=claim,
        admin=admin,
        decision=payload.decision,
        admin_notes=payload.admin_notes,
        handover_location=payload.handover_location,
        handover_time=payload.handover_time,
        handover_instructions=payload.handover_instructions,
    )
    db.commit()
    db.refresh(claim)
    return serialize_claim(claim, admin)


@router.patch("/items/{item_type}/{item_id}/status")
def admin_update_item_status(
    item_type: str,
    item_id: int,
    new_status: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if new_status not in {"open", "matched", "claim_pending", "recovered", "flagged"}:
        raise HTTPException(status_code=400, detail="Invalid item status.")

    if item_type == "lost":
        item = db.query(LostItem).filter(LostItem.id == item_id).first()
    elif item_type == "found":
        item = db.query(FoundItem).filter(FoundItem.id == item_id).first()
    else:
        raise HTTPException(status_code=400, detail="item_type must be 'lost' or 'found'.")

    if not item:
        raise HTTPException(status_code=404, detail="Item not found.")

    item.status = new_status
    coordinator.log_activity(
        db,
        entity_type=item_type,
        entity_id=item_id,
        agent_name="Admin Action",
        step_order=5,
        action=f"Status updated to '{new_status}'",
        summary=f"Administrator {admin.name} marked {item_type} item #{item_id} as {new_status}.",
    )
    db.commit()
    return {"message": "Status updated.", "status": new_status}


@router.get("/users", response_model=list[UserOut])
def admin_list_users(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [UserOut.model_validate(u) for u in users]


@router.patch("/users/{user_id}")
def admin_toggle_user(
    user_id: int,
    is_active: bool,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin.id and not is_active:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own admin account.")
    user.is_active = is_active
    db.commit()
    return UserOut.model_validate(user)


@router.put("/weights")
def admin_update_weights(
    payload: WeightsUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    raw = payload.model_dump()
    total = sum(raw.values())
    if total <= 0:
        raise HTTPException(status_code=400, detail="At least one weight must be greater than zero.")
    normalized = {k: round(v / total, 4) for k, v in raw.items()}

    cfg = db.query(SystemConfig).filter(SystemConfig.key == "match_weights").first()
    if cfg:
        cfg.value = normalized
    else:
        cfg = SystemConfig(key="match_weights", value=normalized)
        db.add(cfg)
    db.commit()

    # Re-score open Potential Matches using updated weights
    open_matches = db.query(MatchRecord).filter(MatchRecord.status == "Potential Match").all()
    for m in open_matches:
        scored = matchmaker.score_pair(m.lost_item, m.found_item, normalized)
        m.confidence_score = scored["confidence_score"]
        m.score_breakdown = scored["score_breakdown"]
        m.matching_factors = scored["matching_factors"]
    db.commit()

    return {"weights": normalized, "rescored_matches": len(open_matches)}
