from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, index=True, nullable=False)
    password_hash = Column(String(256), nullable=False)
    role = Column(String(20), default="user", nullable=False)  # 'user' or 'admin'
    phone = Column(String(50), default="")
    department = Column(String(120), default="")
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    lost_items = relationship("LostItem", back_populates="user")
    found_items = relationship("FoundItem", back_populates="user")
    claims = relationship("Claim", back_populates="claimant", foreign_keys="Claim.claimant_id")
    notifications = relationship("Notification", back_populates="user")


class LostItem(Base):
    __tablename__ = "lost_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(180), nullable=False)
    category = Column(String(60), nullable=False, index=True)
    description = Column(Text, nullable=False)
    image_urls = Column(JSON, default=list, nullable=False)
    location_id = Column(String(60), default="other", nullable=False)
    location_name = Column(String(180), nullable=False)
    location_detail = Column(String(200), default="")
    lost_at = Column(DateTime(timezone=True), nullable=False)
    distinctive_features = Column(Text, default="")
    color = Column(String(60), default="")
    brand = Column(String(80), default="")
    identifying_characteristics = Column(Text, default="")  # Kept private
    contact_preference = Column(String(120), default="In-app notification")
    status = Column(String(40), default="open", nullable=False, index=True)
    intake_metadata = Column(JSON, default=dict, nullable=False)
    image_analysis = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="lost_items")
    matches = relationship("MatchRecord", back_populates="lost_item", cascade="all, delete-orphan")


class FoundItem(Base):
    __tablename__ = "found_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(180), nullable=False)
    category = Column(String(60), nullable=False, index=True)
    description = Column(Text, nullable=False)
    image_urls = Column(JSON, default=list, nullable=False)
    location_id = Column(String(60), default="other", nullable=False)
    location_name = Column(String(180), nullable=False)
    location_detail = Column(String(200), default="")
    found_at = Column(DateTime(timezone=True), nullable=False)
    distinctive_characteristics = Column(Text, default="")  # PRIVATE: never exposed publicly
    color = Column(String(60), default="")
    brand = Column(String(80), default="")
    storage_location = Column(String(200), default="Campus Lost & Found Central Desk")
    finder_contact = Column(String(150), default="")  # PRIVATE
    status = Column(String(40), default="open", nullable=False, index=True)
    intake_metadata = Column(JSON, default=dict, nullable=False)
    image_analysis = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="found_items")
    matches = relationship("MatchRecord", back_populates="found_item", cascade="all, delete-orphan")


class MatchRecord(Base):
    __tablename__ = "match_records"
    __table_args__ = (
        UniqueConstraint("lost_item_id", "found_item_id", name="uq_lost_found_pair"),
    )

    id = Column(Integer, primary_key=True, index=True)
    lost_item_id = Column(Integer, ForeignKey("lost_items.id"), nullable=False, index=True)
    found_item_id = Column(Integer, ForeignKey("found_items.id"), nullable=False, index=True)
    confidence_score = Column(Float, nullable=False, index=True)
    score_breakdown = Column(JSON, default=dict, nullable=False)
    matching_factors = Column(JSON, default=list, nullable=False)
    status = Column(String(50), default="Potential Match", nullable=False, index=True)
    is_duplicate = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    lost_item = relationship("LostItem", back_populates="matches")
    found_item = relationship("FoundItem", back_populates="matches")
    claims = relationship("Claim", back_populates="match", cascade="all, delete-orphan")


class Claim(Base):
    __tablename__ = "claims"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("match_records.id"), nullable=False, index=True)
    claimant_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    status = Column(String(50), default="Verification Pending", nullable=False, index=True)
    verification_questions = Column(JSON, default=list, nullable=False)
    verification_answers = Column(JSON, default=list, nullable=False)
    ai_verification_score = Column(Float, default=0.0, nullable=False)
    ai_verification_notes = Column(Text, default="")
    flagged_suspicious = Column(Boolean, default=False, nullable=False)
    flag_reason = Column(Text, default="")
    admin_notes = Column(Text, default="")
    reviewed_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    handover_location = Column(String(200), default="")
    handover_time = Column(String(120), default="")
    handover_instructions = Column(Text, default="")
    handover_code = Column(String(24), default="")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    match = relationship("MatchRecord", back_populates="claims")
    claimant = relationship("User", back_populates="claims", foreign_keys=[claimant_id])


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(180), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(40), default="system", nullable=False)
    related_match_id = Column(Integer, nullable=True)
    related_claim_id = Column(Integer, nullable=True)
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="notifications")


class AgentActivityLog(Base):
    __tablename__ = "agent_activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String(30), nullable=False, index=True)  # 'lost', 'found', 'match', 'claim'
    entity_id = Column(Integer, nullable=False, index=True)
    agent_name = Column(String(80), nullable=False)
    step_order = Column(Integer, default=1, nullable=False)
    action = Column(String(180), nullable=False)
    summary = Column(Text, nullable=False)
    details = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class SystemConfig(Base):
    __tablename__ = "system_configs"

    key = Column(String(80), primary_key=True)
    value = Column(JSON, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class StoredImage(Base):
    """Persists uploaded user photographs in DB so images survive ephemeral container restarts."""

    __tablename__ = "stored_images"

    filename = Column(String(160), primary_key=True)
    content_type = Column(String(80), nullable=False)
    data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
