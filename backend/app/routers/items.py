import io
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from PIL import Image
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..agents.orchestrator import orchestrator
from ..campus_locations import resolve_location
from ..config import settings
from ..database import get_db
from ..models import AgentActivityLog, Claim, FoundItem, LostItem, MatchRecord, Notification, StoredImage, User
from ..schemas import VALID_CATEGORIES
from ..security import get_current_user, get_optional_user
from ..serializers import serialize_found_item, serialize_lost_item, serialize_match

router = APIRouter(prefix="/api", tags=["Items & Dashboard"])


async def _save_validated_images(files: list[UploadFile], db: Session) -> list[str]:
    saved_urls: list[str] = []
    if len(files) > 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You may upload at most 5 photographs per report.",
        )

    for upload in files:
        if not upload.filename:
            continue
        ext = Path(upload.filename).suffix.lower()
        if ext not in settings.ALLOWED_IMAGE_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported image extension '{ext}'. Allowed: jpg, jpeg, png, webp, gif.",
            )
        if upload.content_type and upload.content_type.lower() not in settings.ALLOWED_IMAGE_MIMES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported content type '{upload.content_type}'.",
            )
        raw = await upload.read()
        if len(raw) == 0:
            continue
        if len(raw) > settings.MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Image '{upload.filename}' exceeds {settings.MAX_UPLOAD_MB} MB limit.",
            )
        try:
            with Image.open(io.BytesIO(raw)) as img:
                img.verify()
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"File '{upload.filename}' is not a valid image.",
            )

        safe_name = f"{uuid.uuid4().hex}{ext}"
        dest = settings.UPLOAD_DIR / safe_name
        dest.write_bytes(raw)

        mime_map = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".webp": "image/webp",
            ".gif": "image/gif",
        }
        db.add(
            StoredImage(
                filename=safe_name,
                content_type=upload.content_type or mime_map.get(ext, "image/png"),
                data=raw,
            )
        )
        saved_urls.append(f"/uploads/{safe_name}")

    return saved_urls


def _parse_iso_datetime(value: str) -> datetime:
    cleaned = (value or "").strip()
    if not cleaned:
        return datetime.now(timezone.utc)
    try:
        if cleaned.endswith("Z"):
            cleaned = cleaned[:-1] + "+00:00"
        dt = datetime.fromisoformat(cleaned)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid date/time format. Use ISO-8601 format (YYYY-MM-DDTHH:MM).",
        )


@router.post("/items/lost", status_code=status.HTTP_201_CREATED)
async def create_lost_item(
    title: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    location_id: str = Form("other"),
    location_name: str = Form(...),
    location_detail: str = Form(""),
    lost_at: str = Form(...),
    distinctive_features: str = Form(""),
    color: str = Form(""),
    brand: str = Form(""),
    identifying_characteristics: str = Form(""),
    contact_preference: str = Form("In-app notification"),
    images: list[UploadFile] = File(default=[]),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if category not in VALID_CATEGORIES:
        raise HTTPException(status_code=400, detail=f"Invalid category. Choose from: {', '.join(VALID_CATEGORIES)}")
    if len(title.strip()) < 3:
        raise HTTPException(status_code=400, detail="Item name must be at least 3 characters.")
    if len(description.strip()) < 5:
        raise HTTPException(status_code=400, detail="Please provide a meaningful description.")

    image_urls = await _save_validated_images(images, db)
    loc = resolve_location(location_name, location_id)
    lost_dt = _parse_iso_datetime(lost_at)

    lost = LostItem(
        user_id=current_user.id,
        title=title.strip(),
        category=category,
        description=description.strip(),
        image_urls=image_urls,
        location_id=loc["id"],
        location_name=location_name.strip() or loc["name"],
        location_detail=location_detail.strip(),
        lost_at=lost_dt,
        distinctive_features=distinctive_features.strip(),
        color=color.strip(),
        brand=brand.strip(),
        identifying_characteristics=identifying_characteristics.strip(),
        contact_preference=contact_preference.strip(),
        status="open",
    )
    db.add(lost)
    db.commit()
    db.refresh(lost)

    matches = orchestrator.process_lost_submission(db, lost)
    db.refresh(lost)

    logs = (
        db.query(AgentActivityLog)
        .filter(AgentActivityLog.entity_type == "lost", AgentActivityLog.entity_id == lost.id)
        .order_by(AgentActivityLog.step_order.asc())
        .all()
    )

    return {
        "item": serialize_lost_item(lost, current_user),
        "matches": [serialize_match(m, current_user) for m in matches],
        "agent_timeline": [
            {
                "id": l.id,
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


@router.post("/items/found", status_code=status.HTTP_201_CREATED)
async def create_found_item(
    title: str = Form(...),
    category: str = Form(...),
    description: str = Form(...),
    location_id: str = Form("other"),
    location_name: str = Form(...),
    location_detail: str = Form(""),
    found_at: str = Form(...),
    distinctive_characteristics: str = Form(""),
    color: str = Form(""),
    brand: str = Form(""),
    storage_location: str = Form("Campus Lost & Found Central Desk"),
    finder_contact: str = Form(""),
    images: list[UploadFile] = File(default=[]),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if category not in VALID_CATEGORIES:
        raise HTTPException(status_code=400, detail=f"Invalid category. Choose from: {', '.join(VALID_CATEGORIES)}")
    if len(title.strip()) < 3:
        raise HTTPException(status_code=400, detail="Item name must be at least 3 characters.")
    if len(description.strip()) < 5:
        raise HTTPException(status_code=400, detail="Please provide a meaningful description.")

    image_urls = await _save_validated_images(images, db)
    loc = resolve_location(location_name, location_id)
    found_dt = _parse_iso_datetime(found_at)

    found = FoundItem(
        user_id=current_user.id,
        title=title.strip(),
        category=category,
        description=description.strip(),
        image_urls=image_urls,
        location_id=loc["id"],
        location_name=location_name.strip() or loc["name"],
        location_detail=location_detail.strip(),
        found_at=found_dt,
        distinctive_characteristics=distinctive_characteristics.strip(),
        color=color.strip(),
        brand=brand.strip(),
        storage_location=storage_location.strip() or "Campus Lost & Found Central Desk",
        finder_contact=finder_contact.strip(),
        status="open",
    )
    db.add(found)
    db.commit()
    db.refresh(found)

    matches = orchestrator.process_found_submission(db, found)
    db.refresh(found)

    logs = (
        db.query(AgentActivityLog)
        .filter(AgentActivityLog.entity_type == "found", AgentActivityLog.entity_id == found.id)
        .order_by(AgentActivityLog.step_order.asc())
        .all()
    )

    return {
        "item": serialize_found_item(found, current_user),
        "matches": [serialize_match(m, current_user) for m in matches],
        "agent_timeline": [
            {
                "id": l.id,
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


@router.get("/items/lost")
def list_lost_items(
    q: str = "",
    category: str = "",
    status_filter: str = "",
    mine_only: bool = False,
    viewer: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = db.query(LostItem)
    if mine_only:
        if not viewer:
            raise HTTPException(status_code=401, detail="Authentication required.")
        query = query.filter(LostItem.user_id == viewer.id)
    if category:
        query = query.filter(LostItem.category == category)
    if status_filter:
        query = query.filter(LostItem.status == status_filter)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                LostItem.title.ilike(like),
                LostItem.description.ilike(like),
                LostItem.location_name.ilike(like),
                LostItem.brand.ilike(like),
                LostItem.color.ilike(like),
            )
        )
    items = query.order_by(LostItem.created_at.desc()).all()
    return [serialize_lost_item(item, viewer) for item in items]


@router.get("/items/found")
def list_found_items(
    q: str = "",
    category: str = "",
    status_filter: str = "",
    mine_only: bool = False,
    viewer: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = db.query(FoundItem)
    if mine_only:
        if not viewer:
            raise HTTPException(status_code=401, detail="Authentication required.")
        query = query.filter(FoundItem.user_id == viewer.id)
    if category:
        query = query.filter(FoundItem.category == category)
    if status_filter:
        query = query.filter(FoundItem.status == status_filter)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                FoundItem.title.ilike(like),
                FoundItem.description.ilike(like),
                FoundItem.location_name.ilike(like),
                FoundItem.brand.ilike(like),
                FoundItem.color.ilike(like),
            )
        )
    items = query.order_by(FoundItem.created_at.desc()).all()
    return [serialize_found_item(item, viewer) for item in items]


@router.get("/items/{item_type}/{item_id}/timeline")
def get_item_timeline(
    item_type: str,
    item_id: int,
    db: Session = Depends(get_db),
):
    if item_type not in {"lost", "found"}:
        raise HTTPException(status_code=400, detail="item_type must be 'lost' or 'found'.")
    logs = (
        db.query(AgentActivityLog)
        .filter(AgentActivityLog.entity_type == item_type, AgentActivityLog.entity_id == item_id)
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
            "details": l.details,
            "created_at": l.created_at,
        }
        for l in logs
    ]


@router.get("/dashboard/user")
def get_user_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lost_items = db.query(LostItem).filter(LostItem.user_id == current_user.id).order_by(LostItem.created_at.desc()).all()
    found_items = db.query(FoundItem).filter(FoundItem.user_id == current_user.id).order_by(FoundItem.created_at.desc()).all()

    lost_ids = [i.id for i in lost_items]
    found_ids = [i.id for i in found_items]

    match_query = db.query(MatchRecord).filter(MatchRecord.is_duplicate == False)  # noqa: E712
    if lost_ids or found_ids:
        conds = []
        if lost_ids:
            conds.append(MatchRecord.lost_item_id.in_(lost_ids))
        if found_ids:
            conds.append(MatchRecord.found_item_id.in_(found_ids))
        user_matches = match_query.filter(or_(*conds)).order_by(MatchRecord.confidence_score.desc()).all()
    else:
        user_matches = []

    claims = db.query(Claim).filter(Claim.claimant_id == current_user.id).order_by(Claim.created_at.desc()).all()
    pending_claims = [c for c in claims if c.status in {"Verification Pending", "Verification In Progress", "Awaiting Admin Review", "Approved", "Recovery Scheduled"}]
    recovered_claims = [c for c in claims if c.status == "Recovered"]

    recent_notifs = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(8)
        .all()
    )

    recent_logs = (
        db.query(AgentActivityLog)
        .order_by(AgentActivityLog.created_at.desc())
        .limit(10)
        .all()
    )

    return {
        "metrics": {
            "total_lost_reports": len(lost_items),
            "total_found_reports": len(found_items),
            "potential_matches": len(user_matches),
            "pending_claims": len(pending_claims),
            "recovered_items": len(recovered_claims),
        },
        "lost_items": [serialize_lost_item(i, current_user) for i in lost_items[:6]],
        "found_items": [serialize_found_item(i, current_user) for i in found_items[:6]],
        "recommended_matches": [serialize_match(m, current_user) for m in user_matches[:6]],
        "recent_notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "type": n.type,
                "is_read": n.is_read,
                "created_at": n.created_at,
            }
            for n in recent_notifs
        ],
        "recent_activity": [
            {
                "id": l.id,
                "agent_name": l.agent_name,
                "action": l.action,
                "summary": l.summary,
                "created_at": l.created_at,
            }
            for l in recent_logs
        ],
    }
