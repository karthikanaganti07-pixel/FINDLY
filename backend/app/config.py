import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BASE_DIR.parent

load_dotenv(ROOT_DIR / ".env")
load_dotenv(BASE_DIR / ".env")


def _normalize_database_url(raw_url: str) -> str:
    url = (raw_url or "").strip()
    if not url:
        return f"sqlite:///{(BASE_DIR / 'findly.db').as_posix()}"
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


def _parse_origins(raw: str) -> list[str]:
    defaults = ["http://localhost:5173", "http://127.0.0.1:5173"]
    extra = [o.strip().rstrip("/") for o in (raw or "").split(",") if o.strip()]
    merged: list[str] = []
    for origin in defaults + extra:
        if origin not in merged:
            merged.append(origin)
    return merged


class Settings:
    APP_NAME: str = os.getenv("APP_NAME", "FINDLY")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    SECRET_KEY: str = os.getenv("SECRET_KEY", "findly-dev-ephemeral-secret-key-change-me")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "720"))

    DATABASE_URL: str = _normalize_database_url(os.getenv("DATABASE_URL", ""))

    CORS_ORIGINS: list[str] = _parse_origins(os.getenv("CORS_ORIGINS", ""))
    CORS_ORIGIN_REGEX: str = os.getenv("CORS_ORIGIN_REGEX", "").strip()

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

    SMTP_HOST: str = os.getenv("SMTP_HOST", "").strip()
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str = os.getenv("SMTP_USER", "").strip()
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "").strip()
    SMTP_FROM: str = os.getenv("SMTP_FROM", "noreply@findly.local").strip()

    MAX_UPLOAD_MB: int = int(os.getenv("MAX_UPLOAD_MB", "5"))
    MAX_UPLOAD_BYTES: int = MAX_UPLOAD_MB * 1024 * 1024
    ALLOWED_IMAGE_EXTENSIONS: set[str] = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
    ALLOWED_IMAGE_MIMES: set[str] = {"image/jpeg", "image/png", "image/webp", "image/gif"}

    UPLOAD_DIR: Path = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
    DEMO_UPLOAD_DIR: Path = BASE_DIR / "uploads" / "demo"

    DEFAULT_WEIGHTS: dict[str, float] = {
        "image_similarity": 0.30,
        "description_similarity": 0.25,
        "category_attributes": 0.20,
        "location_proximity": 0.15,
        "time_proximity": 0.10,
    }


settings = Settings()
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.DEMO_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
