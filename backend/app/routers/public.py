from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..campus_locations import CAMPUS_LOCATIONS
from ..config import settings
from ..database import engine, get_db
from ..models import Claim, FoundItem, LostItem, MatchRecord

router = APIRouter(prefix="/api", tags=["Public"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception:
        raise HTTPException(status_code=503, detail="Database unavailable")
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "environment": settings.ENVIRONMENT,
        "database": engine.dialect.name,
        "database_status": db_status,
        "ai_mode": "gemini-hybrid" if bool(settings.GEMINI_API_KEY) else "offline-cv-semantic-engine",
    }


@router.get("/locations")
def get_campus_locations():
    return {"locations": CAMPUS_LOCATIONS}


@router.get("/public/stats")
def get_public_stats(db: Session = Depends(get_db)):
    total_lost = db.query(LostItem).count()
    total_found = db.query(FoundItem).count()
    total_matches = db.query(MatchRecord).filter(MatchRecord.is_duplicate == False).count()  # noqa: E712
    recovered_claims = db.query(Claim).filter(Claim.status == "Recovered").all()
    recovered_count = len(recovered_claims)

    avg_confidence = 0.0
    all_matches = db.query(MatchRecord).all()
    if all_matches:
        avg_confidence = round(sum(m.confidence_score for m in all_matches) / len(all_matches), 1)

    stories = []
    for c in recovered_claims[:4]:
        if c.match and c.match.lost_item and c.match.found_item:
            stories.append(
                {
                    "id": c.id,
                    "item_title": c.match.lost_item.title,
                    "category": c.match.lost_item.category,
                    "location": c.match.found_item.location_name,
                    "confidence": c.match.confidence_score,
                    "image_url": (c.match.found_item.image_urls or [None])[0],
                    "summary": (
                        f"Matched with {c.match.confidence_score:.0f}% AI confidence and verified privately "
                        f"before safe return at {c.handover_location or c.match.found_item.location_name}."
                    ),
                }
            )

    recovery_rate = round((recovered_count / max(1, total_lost)) * 100, 1)
    return {
        "total_lost": total_lost,
        "total_found": total_found,
        "total_matches": total_matches,
        "recovered_count": recovered_count,
        "recovery_rate": min(99.0, recovery_rate),
        "avg_confidence": avg_confidence,
        "ai_provider": "Gemini Vision + Semantic" if settings.GEMINI_API_KEY else "Offline CV + Semantic Engine",
        "stories": stories,
    }
