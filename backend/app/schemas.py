from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, Field, field_validator

VALID_CATEGORIES = [
    "Electronics",
    "ID Cards",
    "Wallets",
    "Bags",
    "Books",
    "Clothing",
    "Accessories",
    "Keys",
    "Other",
]

VALID_CLAIM_STATUSES = [
    "Verification Pending",
    "Verification In Progress",
    "Awaiting Admin Review",
    "Approved",
    "Rejected",
    "Recovery Scheduled",
    "Recovered",
]


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=200)
    password: str = Field(..., min_length=8, max_length=128)
    phone: str = Field(default="", max_length=50)
    department: str = Field(default="", max_length=120)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        v = v.strip().lower()
        if "@" not in v or "." not in v.split("@")[-1]:
            raise ValueError("Please provide a valid email address.")
        return v

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters long.")
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password must include at least one letter and one number.")
        return v


class UserLogin(BaseModel):
    email: str
    password: str


class DemoLoginRequest(BaseModel):
    role: str = Field(default="user", pattern="^(user|admin)$")


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    phone: str
    department: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class LostItemOut(BaseModel):
    id: int
    user_id: int
    reporter_name: Optional[str] = None
    title: str
    category: str
    description: str
    image_urls: list[str]
    location_id: str
    location_name: str
    location_detail: str
    lost_at: datetime
    distinctive_features: str
    color: str
    brand: str
    identifying_characteristics: Optional[str] = None  # Protected: owner/admin only
    contact_preference: Optional[str] = None  # Protected: owner/admin only
    status: str
    intake_metadata: dict[str, Any]
    image_analysis: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class FoundItemOut(BaseModel):
    id: int
    user_id: int
    reporter_name: Optional[str] = None
    title: str
    category: str
    description: str
    image_urls: list[str]
    location_id: str
    location_name: str
    location_detail: str
    found_at: datetime
    distinctive_characteristics: Optional[str] = None  # Protected: finder/admin only
    color: str
    brand: str
    storage_location: str
    finder_contact: Optional[str] = None  # Protected: finder/admin only
    status: str
    intake_metadata: dict[str, Any]
    image_analysis: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class MatchOut(BaseModel):
    id: int
    lost_item_id: int
    found_item_id: int
    confidence_score: float
    score_breakdown: dict[str, Any]
    matching_factors: list[str]
    status: str
    is_duplicate: bool
    created_at: datetime
    updated_at: datetime
    lost_item: LostItemOut
    found_item: FoundItemOut
    active_claim_id: Optional[int] = None
    active_claim_status: Optional[str] = None


class ClaimCreate(BaseModel):
    match_id: int


class VerificationAnswerItem(BaseModel):
    id: str
    answer: str = Field(..., min_length=1, max_length=500)


class ClaimAnswersSubmit(BaseModel):
    answers: list[VerificationAnswerItem]


class AdminClaimDecision(BaseModel):
    decision: str = Field(..., pattern="^(approve|reject|schedule|recover)$")
    admin_notes: str = Field(default="", max_length=1000)
    handover_location: str = Field(default="", max_length=200)
    handover_time: str = Field(default="", max_length=120)
    handover_instructions: str = Field(default="", max_length=1000)


class ClaimOut(BaseModel):
    id: int
    match_id: int
    claimant_id: int
    claimant_name: Optional[str] = None
    status: str
    verification_questions: list[dict[str, Any]]
    verification_answers: list[dict[str, Any]]
    ai_verification_score: float
    ai_verification_notes: str
    flagged_suspicious: bool
    flag_reason: str
    admin_notes: str
    handover_location: str
    handover_time: str
    handover_instructions: str
    handover_code: str
    created_at: datetime
    updated_at: datetime
    match: Optional[MatchOut] = None


class NotificationOut(BaseModel):
    id: int
    user_id: int
    title: str
    message: str
    type: str
    related_match_id: Optional[int]
    related_claim_id: Optional[int]
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AgentActivityOut(BaseModel):
    id: int
    entity_type: str
    entity_id: int
    agent_name: str
    step_order: int
    action: str
    summary: str
    details: dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}


class WeightsUpdate(BaseModel):
    image_similarity: float = Field(..., ge=0.0, le=1.0)
    description_similarity: float = Field(..., ge=0.0, le=1.0)
    category_attributes: float = Field(..., ge=0.0, le=1.0)
    location_proximity: float = Field(..., ge=0.0, le=1.0)
    time_proximity: float = Field(..., ge=0.0, le=1.0)
