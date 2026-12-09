"""Multi-Agent Orchestrator coordinating all 5 FINDLY AI Agents."""

from sqlalchemy.orm import Session

from ..models import FoundItem, LostItem, MatchRecord
from .image_agent import ImageIntelligenceAgent
from .intake_agent import IntakeAgent
from .matchmaking_agent import MatchmakingAgent
from .recovery_agent import RecoveryCoordinatorAgent
from .verification_agent import OwnershipVerificationAgent


class AgentOrchestrator:
    def __init__(self) -> None:
        self.intake = IntakeAgent()
        self.image = ImageIntelligenceAgent()
        self.matchmaking = MatchmakingAgent()
        self.verification = OwnershipVerificationAgent()
        self.recovery = RecoveryCoordinatorAgent()

    def process_lost_submission(self, db: Session, lost: LostItem) -> list[MatchRecord]:
        # Step 1: Intake Agent
        intake_meta = self.intake.process(
            report_type="lost",
            title=lost.title,
            category=lost.category,
            description=lost.description,
            color=lost.color,
            brand=lost.brand,
            location_name=lost.location_name,
            distinctive_text=f"{lost.distinctive_features} {lost.identifying_characteristics}",
            image_count=len(lost.image_urls or []),
        )
        lost.intake_metadata = intake_meta
        self.recovery.log_activity(
            db,
            entity_type="lost",
            entity_id=lost.id,
            agent_name=self.intake.name,
            step_order=1,
            action="Processed lost item report",
            summary=(
                f"Normalized '{lost.title}' ({lost.category}); completeness {intake_meta['completeness_score']}%. "
                f"Extracted {len(intake_meta['semantic_tokens'])} semantic tokens."
            ),
            details={"missing_info": intake_meta["missing_info"], "colors": intake_meta["extracted_colors"]},
        )

        # Step 2: Image Intelligence Agent
        img_meta = self.image.analyze_images(
            lost.image_urls or [],
            category_hint=lost.category,
            title_hint=lost.title,
        )
        lost.image_analysis = img_meta
        self.recovery.log_activity(
            db,
            entity_type="lost",
            entity_id=lost.id,
            agent_name=self.image.name,
            step_order=2,
            action="Analyzed uploaded visual evidence",
            summary=f"[{img_meta['provider_label']}] {img_meta['visual_summary']}",
            details={"mode": img_meta["analyzer_mode"], "dominant_color": img_meta.get("dominant_color")},
        )

        # Step 3: Matchmaking Agent
        matches = self.matchmaking.match_lost_item(db, lost)
        self.recovery.log_activity(
            db,
            entity_type="lost",
            entity_id=lost.id,
            agent_name=self.matchmaking.name,
            step_order=3,
            action=f"Identified {len(matches)} potential match(es)",
            summary=(
                f"Top confidence: {matches[0].confidence_score:.1f}%."
                if matches
                else "No found items exceeded matching threshold yet; monitoring incoming reports."
            ),
            details={"match_ids": [m.id for m in matches]},
        )

        # Step 4 & 5: Verification prep + Recovery notifications
        if matches:
            top = matches[0]
            self.recovery.log_activity(
                db,
                entity_type="lost",
                entity_id=lost.id,
                agent_name=self.verification.name,
                step_order=4,
                action="Prepared private ownership verification gate",
                summary=f"Ready to generate protected verification challenges for top match #{top.id}.",
                details={"top_match_id": top.id},
            )
            self.recovery.handle_matches_discovered(db, matches, trigger_source="lost")
            self.recovery.log_activity(
                db,
                entity_type="lost",
                entity_id=lost.id,
                agent_name=self.recovery.name,
                step_order=5,
                action="Initiated match notifications",
                summary=f"Dispatched in-app alerts for {min(3, len(matches))} ranked potential match(es).",
                details={"notified_matches": [m.id for m in matches[:3]]},
            )

        db.commit()
        return matches

    def process_found_submission(self, db: Session, found: FoundItem) -> list[MatchRecord]:
        # Step 1: Intake Agent
        intake_meta = self.intake.process(
            report_type="found",
            title=found.title,
            category=found.category,
            description=found.description,
            color=found.color,
            brand=found.brand,
            location_name=found.location_name,
            distinctive_text=found.distinctive_characteristics,
            image_count=len(found.image_urls or []),
        )
        found.intake_metadata = intake_meta
        self.recovery.log_activity(
            db,
            entity_type="found",
            entity_id=found.id,
            agent_name=self.intake.name,
            step_order=1,
            action="Processed found item report",
            summary=(
                f"Normalized '{found.title}' ({found.category}); protected private verification metadata sealed."
            ),
            details={"completeness_score": intake_meta["completeness_score"]},
        )

        # Step 2: Image Intelligence Agent
        img_meta = self.image.analyze_images(
            found.image_urls or [],
            category_hint=found.category,
            title_hint=found.title,
        )
        found.image_analysis = img_meta
        self.recovery.log_activity(
            db,
            entity_type="found",
            entity_id=found.id,
            agent_name=self.image.name,
            step_order=2,
            action="Analyzed found item photograph",
            summary=f"[{img_meta['provider_label']}] {img_meta['visual_summary']}",
            details={"mode": img_meta["analyzer_mode"], "dominant_color": img_meta.get("dominant_color")},
        )

        # Step 3: Matchmaking Agent
        matches = self.matchmaking.match_found_item(db, found)
        self.recovery.log_activity(
            db,
            entity_type="found",
            entity_id=found.id,
            agent_name=self.matchmaking.name,
            step_order=3,
            action=f"Identified {len(matches)} potential owner match(es)",
            summary=(
                f"Top confidence: {matches[0].confidence_score:.1f}%."
                if matches
                else "No matching lost reports yet; indexed for real-time incoming lost reports."
            ),
            details={"match_ids": [m.id for m in matches]},
        )

        # Step 4 & 5: Verification prep + Recovery notifications
        if matches:
            top = matches[0]
            self.recovery.log_activity(
                db,
                entity_type="found",
                entity_id=found.id,
                agent_name=self.verification.name,
                step_order=4,
                action="Sealed private verification questions",
                summary="Private finder details locked behind claimant challenge workflow.",
                details={"top_match_id": top.id},
            )
            self.recovery.handle_matches_discovered(db, matches, trigger_source="found")
            self.recovery.log_activity(
                db,
                entity_type="found",
                entity_id=found.id,
                agent_name=self.recovery.name,
                step_order=5,
                action="Notified potential owner(s)",
                summary=f"Sent match notifications for {min(3, len(matches))} ranked candidate(s).",
                details={"notified_matches": [m.id for m in matches[:3]]},
            )

        db.commit()
        return matches


orchestrator = AgentOrchestrator()
