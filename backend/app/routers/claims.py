from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..agents.recovery_agent import RecoveryCoordinatorAgent
from ..agents.verification_agent import OwnershipVerificationAgent
from ..database import get_db
from ..models import AgentActivityLog, Claim, FoundItem, LostItem, MatchRecord, User
from ..schemas import ClaimAnswersSubmit, ClaimCreate
from ..security import get_current_user
from ..serializers import serialize_claim

router = APIRouter(prefix="/api/claims", tags=["Ownership Verification & Claims"])

verifier = OwnershipVerificationAgent()
coordinator = RecoveryCoordinatorAgent()


@router.post("", status_code=status.HTTP_201_CREATED)
def start_claim(
    payload: ClaimCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    match = db.query(MatchRecord).filter(MatchRecord.id == payload.match_id).first()
    if not match or match.is_duplicate:
        raise HTTPException(status_code=404, detail="Match record not found.")

    if match.status in {"Approved", "Recovery Scheduled", "Recovered"}:
        raise HTTPException(status_code=409, detail="This item already has an approved or completed recovery claim.")

    # Authorization guard: protect against unauthorized third-party hijacking
    if current_user.role != "admin" and match.lost_item.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the lost-item reporter (or an administrator) may initiate an ownership claim on this match.",
        )

    existing = (
        db.query(Claim)
        .filter(
            Claim.match_id == match.id,
            Claim.claimant_id == current_user.id,
            Claim.status != "Rejected",
        )
        .first()
    )
    if existing:
        return serialize_claim(existing, current_user)

    questions = verifier.generate_questions(match)

    claim = Claim(
        match_id=match.id,
        claimant_id=current_user.id,
        status="Verification In Progress",
        verification_questions=questions,
        verification_answers=[],
    )
    match.status = "Verification In Progress"
    db.add(claim)
    db.flush()

    coordinator.log_activity(
        db,
        entity_type="claim",
        entity_id=claim.id,
        agent_name=verifier.name,
        step_order=4,
        action="Generated private ownership verification questions",
        summary=f"Created {len(questions)} private challenges from sealed found-item metadata.",
        details={"question_count": len(questions)},
    )
    coordinator.notify(
        db,
        user_id=current_user.id,
        title="Ownership Verification Required",
        message=f"Answer the private verification questions for '{match.found_item.title}' to proceed.",
        notif_type="verification",
        related_match_id=match.id,
        related_claim_id=claim.id,
    )
    db.commit()
    db.refresh(claim)
    return serialize_claim(claim, current_user)


@router.get("")
def list_claims(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "admin":
        claims = db.query(Claim).order_by(Claim.updated_at.desc()).all()
    else:
        claims = (
            db.query(Claim)
            .join(MatchRecord, Claim.match_id == MatchRecord.id)
            .join(LostItem, MatchRecord.lost_item_id == LostItem.id)
            .join(FoundItem, MatchRecord.found_item_id == FoundItem.id)
            .filter(
                or_(
                    Claim.claimant_id == current_user.id,
                    LostItem.user_id == current_user.id,
                    FoundItem.user_id == current_user.id,
                )
            )
            .order_by(Claim.updated_at.desc())
            .all()
        )
    return [serialize_claim(c, current_user) for c in claims]


@router.get("/{claim_id}")
def get_claim(
    claim_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    claim = db.query(Claim).filter(Claim.id == claim_id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")
    involved = current_user.id in {
        claim.claimant_id,
        claim.match.lost_item.user_id,
        claim.match.found_item.user_id,
    }
    if current_user.role != "admin" and not involved:
        raise HTTPException(status_code=403, detail="Not authorized to view this claim.")
    return serialize_claim(claim, current_user)


@router.post("/{claim_id}/verify")
def submit_verification_answers(
    claim_id: int,
    payload: ClaimAnswersSubmit,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    claim = db.query(Claim).filter(Claim.id == claim_id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")
    if current_user.role != "admin" and claim.claimant_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the claimant may submit verification answers.")
    if claim.status in {"Approved", "Recovery Scheduled", "Recovered"}:
        raise HTTPException(status_code=409, detail="Claim has already been approved.")

    questions = claim.verification_questions or []
    q_map = {q["id"]: q["question"] for q in questions}
    answers_list = [
        {"id": a.id, "question": q_map.get(a.id, a.id), "answer": a.answer.strip()}
        for a in payload.answers
    ]

    evaluation = verifier.evaluate_answers(questions, answers_list, claim.match)
    claim.verification_answers = answers_list
    claim.ai_verification_score = evaluation["ai_verification_score"]
    claim.flagged_suspicious = evaluation["flagged_suspicious"]
    claim.flag_reason = evaluation["flag_reason"]
    claim.ai_verification_notes = evaluation["ai_verification_notes"]

    coordinator.log_activity(
        db,
        entity_type="claim",
        entity_id=claim.id,
        agent_name=verifier.name,
        step_order=4,
        action="Evaluated private ownership verification answers",
        summary=(
            f"Verification alignment: {claim.ai_verification_score:.0f}%. "
            + ("Flagged for administrator inspection." if claim.flagged_suspicious else "Consistent with private metadata.")
        ),
        details={"score": claim.ai_verification_score, "flagged": claim.flagged_suspicious},
    )

    # Agent 5 escalates to Administrator Review (never auto-releases solely on AI score)
    coordinator.handle_claim_submitted(db, claim)
    db.commit()
    db.refresh(claim)
    return serialize_claim(claim, current_user)


@router.get("/{claim_id}/timeline")
def get_claim_timeline(
    claim_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    claim = db.query(Claim).filter(Claim.id == claim_id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")
    logs = (
        db.query(AgentActivityLog)
        .filter(
            or_(
                (AgentActivityLog.entity_type == "claim") & (AgentActivityLog.entity_id == claim.id),
                (AgentActivityLog.entity_type == "lost") & (AgentActivityLog.entity_id == claim.match.lost_item_id),
                (AgentActivityLog.entity_type == "found") & (AgentActivityLog.entity_id == claim.match.found_item_id),
            )
        )
        .order_by(AgentActivityLog.step_order.asc(), AgentActivityLog.created_at.asc())
        .all()
    )
    return [
        {
            "id": l.id,
            "agent_name": l.agent_name,
            "step_order": l.step_order,
            "action": l.action,
            "summary": l.summary,
            "created_at": l.created_at,
        }
        for l in logs
    ]
