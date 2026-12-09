from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine, get_db
from .models import StoredImage
from .routers import admin, auth, claims, items, matches, notifications, public
from .seed import seed_demo_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="FINDLY — AI Lost & Found Intelligence Platform",
    description="Multi-agent AI lost-and-found matching, private ownership verification, and recovery orchestration API.",
    version="1.0.0",
    lifespan=lifespan,
)

cors_kwargs: dict = {
    "allow_origins": ["*"] if settings.ENVIRONMENT == "development" and len(settings.CORS_ORIGINS) <= 2 else settings.CORS_ORIGINS,
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["*"],
}
if settings.CORS_ORIGIN_REGEX:
    cors_kwargs["allow_origin_regex"] = settings.CORS_ORIGIN_REGEX

app.add_middleware(CORSMiddleware, **cors_kwargs)


@app.exception_handler(Exception)
async def safe_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again later."},
    )


@app.get("/uploads/{file_path:path}")
def serve_uploaded_file(file_path: str, db: Session = Depends(get_db)):
    clean = file_path.strip("/")
    if not clean or ".." in Path(clean).parts:
        raise HTTPException(status_code=400, detail="Invalid file path.")

    # 1. Check tracked demo assets
    if clean.startswith("demo/"):
        demo_target = (settings.DEMO_UPLOAD_DIR / clean[len("demo/") :]).resolve()
        if str(demo_target).startswith(str(settings.DEMO_UPLOAD_DIR.resolve())) and demo_target.is_file():
            return FileResponse(demo_target, headers={"Cache-Control": "public, max-age=86400"})

    # 2. Check local disk cache
    disk_target = (settings.UPLOAD_DIR / clean).resolve()
    if str(disk_target).startswith(str(settings.UPLOAD_DIR.resolve())) and disk_target.is_file():
        return FileResponse(disk_target, headers={"Cache-Control": "public, max-age=86400"})

    # 3. Fall back to persistent DB StoredImage (survives container restarts/redeploys)
    stored = db.query(StoredImage).filter(StoredImage.filename == clean).first()
    if stored:
        try:
            disk_target.parent.mkdir(parents=True, exist_ok=True)
            disk_target.write_bytes(stored.data)
        except Exception:
            pass
        return Response(
            content=stored.data,
            media_type=stored.content_type or "image/png",
            headers={"Cache-Control": "public, max-age=86400"},
        )

    raise HTTPException(status_code=404, detail="Uploaded image not found.")


app.include_router(public.router)
app.include_router(auth.router)
app.include_router(items.router)
app.include_router(matches.router)
app.include_router(claims.router)
app.include_router(notifications.router)
app.include_router(admin.router)
