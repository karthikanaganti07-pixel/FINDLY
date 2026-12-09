"""AGENT 5 — RECOVERY COORDINATOR AGENT.

Responsibilities:
- Coordinate claim workflow & state transitions
- Notify relevant users (owner, finder, admins)
- Update recovery status & arrange handover instructions
- Track completed recoveries & maintain activity history
- Escalate uncertain/flagged cases to administrators
"""

import secrets
from typing import Optional
from sqlalchemy.orm import Session

from ..models import AgentActivityLog, Claim, MatchRecord, Notification, User


class RecoveryCoordinatorAgent:
    """Coordinates notifications, escalations, handover scheduling, and recovery completion."""

    name = "Recovery Coordinator Agent"

    def log_activity(
        self,
        db: Session,
        *,
        entity_type: str,
        entity_id: int,
        agent_name: str,
        step_order: int,
        action: str,
        summary: str,
        details: Optional[dict] = None,
    ) -> AgentActivityLog:
        entry = AgentActivityLog(
            entity_type=entity_type,
            entity_id=entity_id,
            agent_name=agent_name,
            step_order=step_order,
            action=action,
            summary=summary,
            details=details or {},
        )
        db.add(entry)
        return entry

    def notify(
        self,
        db: Session,
        *,
        user_id: int,
        title: str,
        message: str,
        notif_type: str,
        related_match_id: Optional[int] = None,
        related_claim_id: Optional[int] = None,
    ) -> Notification:
        notif = Notification(
            user_id=user_id,
            title=title,
            message=message,
            type=notif_type,
            related_match_id=related_match_id,
            related_claim_id=related_claim_id,
            is_read=False,
        )
        db.add(notif)
        return notif

    def notify_admins(
        self,
        db: Session,
        *,
        title: str,
        message: str,
        notif_type: str,
        related_match_id: Optional[int] = None,
        related_claim_id: Optional[int] = None,
    ) -> None:
        admins = db.query(User).filter(User.role == "admin", User.is_active == True).all()  # noqa: E712
        for admin in admins:
            self.notify(
                db,
                user_id=admin.id,
                title=title,
                message=message,
                notif_type=notif_type,
                related_match_id=related_match_id,
                related_claim_id=related_claim_id,
            )

    def handle_matches_discovered(self, db: Session, matches: list[MatchRecord], trigger_source: str) -> None:
        for m in matches[:3]:  # Notify top matches
            lost_owner_id = m.lost_item.user_id
            found_finder_id = m.found_item.user_id
            self.notify(
                db,
                user_id=lost_owner_id,
                title=f"Potential AI Match ({m.confidence_score:.0f}%)",
                message=(
                    f"FINDLY matched your lost '{m.lost_item.title}' with a found "
                    f"'{m.found_item.title}' at {m.found_item.location_name}. "
                    "Start ownership verification to claim it."
                ),
                notif_type="match",
                related_match_id=m.id,
            )
            if found_finder_id != lost_owner_id:
                self.notify(
                    db,
                    user_id=found_finder_id,
                    title=f"Potential Owner Located ({m.confidence_score:.0f}%)",
                    message=(
                        f"Your found report '{m.found_item.title}' matched a lost report "
                        f"'{m.lost_item.title}'. Awaiting claimant verification."
                    ),
                    notif_type="match",
                    related_match_id=m.id,
                )

    def handle_claim_submitted(self, db: Session, claim: Claim) -> None:
        match = claim.match
        claim.status = "Awaiting Admin Review"
        match.status = "Awaiting Admin Review"
        match.lost_item.status = "claim_pending"
        match.found_item.status = "claim_pending"

        flag_msg = " [FLAGGED FOR CAREFUL REVIEW]" if claim.flagged_suspicious else ""
        self.notify(
            db,
            user_id=claim.claimant_id,
            title="Verification Answers Submitted",
            message=(
                f"Your verification answers for '{match.found_item.title}' have been evaluated "
                f"and routed to an administrator for final approval."
            ),
            notif_type="verification",
            related_match_id=match.id,
            related_claim_id=claim.id,
        )
        self.notify_admins(
            db,
            title=f"Claim Review Required{flag_msg}",
            message=(
                f"Claim #{claim.id} by {claim.claimant.name} for '{match.found_item.title}' "
                f"(Verification Score: {claim.ai_verification_score:.0f}%). "
                f"{claim.flag_reason if claim.flagged_suspicious else 'Ready for review.'}"
            ),
            notif_type="claim",
            related_match_id=match.id,
            related_claim_id=claim.id,
        )
        self.log_activity(
            db,
            entity_type="claim",
            entity_id=claim.id,
            agent_name=self.name,
            step_order=5,
            action="Escalated claim for Administrator Review",
            summary=(
                f"Verification score {claim.ai_verification_score:.0f}%. "
                + (f"Flagged: {claim.flag_reason}" if claim.flagged_suspicious else "Queued for admin sign-off.")
            ),
            details={"flagged": claim.flagged_suspicious, "score": claim.ai_verification_score},
        )

    def apply_admin_decision(
        self,
        db: Session,
        *,
        claim: Claim,
        admin: User,
        decision: str,
        admin_notes: str = "",
        handover_location: str = "",
        handover_time: str = "",
        handover_instructions: str = "",
    ) -> Claim:
        match = claim.match
        claim.reviewed_by_id = admin.id
        if admin_notes:
            claim.admin_notes = admin_notes

        if decision == "approve":
            claim.status = "Approved"
            match.status = "Approved"
            if not claim.handover_code:
                claim.handover_code = f"FND-{secrets.token_hex(3).upper()}"
            if not claim.handover_location:
                claim.handover_location = handover_location or match.found_item.storage_location or "Campus Lost & Found Central Desk"
            if not claim.handover_time:
                claim.handover_time = handover_time or "Next campus business day, 10:00 AM - 4:00 PM"
            if not claim.handover_instructions:
                claim.handover_instructions = (
                    handover_instructions
                    or f"Bring your campus ID and present handover code {claim.handover_code} at the desk."
                )
            self.notify(
                db,
                user_id=claim.claimant_id,
                title="Claim Approved!",
                message=(
                    f"Your claim for '{match.found_item.title}' was approved. "
                    f"Handover Code: {claim.handover_code} at {claim.handover_location}."
                ),
                notif_type="approval",
                related_match_id=match.id,
                related_claim_id=claim.id,
            )
            action_label = "Claim approved by Administrator"

        elif decision == "schedule":
            claim.status = "Recovery Scheduled"
            match.status = "Recovery Scheduled"
            if not claim.handover_code:
                claim.handover_code = f"FND-{secrets.token_hex(3).upper()}"
            claim.handover_location = handover_location or claim.handover_location or match.found_item.storage_location
            claim.handover_time = handover_time or claim.handover_time or "Tomorrow, 2:00 PM"
            claim.handover_instructions = (
                handover_instructions
                or claim.handover_instructions
                or f"Present code {claim.handover_code} and photo ID at {claim.handover_location}."
            )
            self.notify(
                db,
                user_id=claim.claimant_id,
                title="Recovery Handover Scheduled",
                message=(
                    f"Pickup for '{match.found_item.title}' is scheduled at {claim.handover_location} "
                    f"({claim.handover_time}). Code: {claim.handover_code}."
                ),
                notif_type="recovery",
                related_match_id=match.id,
                related_claim_id=claim.id,
            )
            action_label = "Recovery handover scheduled"

        elif decision == "recover":
            claim.status = "Recovered"
            match.status = "Recovered"
            match.lost_item.status = "recovered"
            match.found_item.status = "recovered"
            self.notify(
                db,
                user_id=claim.claimant_id,
                title="Item Successfully Recovered!",
                message=f"'{match.found_item.title}' has been marked as recovered. Welcome back!",
                notif_type="recovery",
                related_match_id=match.id,
                related_claim_id=claim.id,
            )
            if match.found_item.user_id != claim.claimant_id:
                self.notify(
                    db,
                    user_id=match.found_item.user_id,
                    title="Found Item Returned to Owner",
                    message=f"Thank you! The '{match.found_item.title}' you reported has been safely returned.",
                    notif_type="recovery",
                    related_match_id=match.id,
                    related_claim_id=claim.id,
                )
            action_label = "Item recovery completed"

        else:  # reject
            claim.status = "Rejected"
            match.status = "Rejected"
            match.lost_item.status = "matched"
            match.found_item.status = "matched"
            self.notify(
                db,
                user_id=claim.claimant_id,
                title="Claim Not Approved",
                message=(
                    f"Your claim for '{match.found_item.title}' could not be verified. "
                    f"Reason: {admin_notes or 'Verification details did not match item records.'}"
                ),
                notif_type="rejection",
                related_match_id=match.id,
                related_claim_id=claim.id,
            )
            action_label = "Claim rejected by Administrator"

        self.log_activity(
            db,
            entity_type="claim",
            entity_id=claim.id,
            agent_name=self.name,
            step_order=5,
            action=action_label,
            summary=f"Admin {admin.name} updated claim #{claim.id} to {claim.status}.",
            details={"decision": decision, "status": claim.status},
        )
        return claim
