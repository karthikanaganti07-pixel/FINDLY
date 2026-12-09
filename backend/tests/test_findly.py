import io
from datetime import datetime, timezone
from PIL import Image
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.seed import seed_demo_data


@pytest.fixture()
def client(tmp_path, monkeypatch):
    from app.config import settings

    test_uploads = tmp_path / "uploads"
    test_demo = test_uploads / "demo"
    test_demo.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(settings, "UPLOAD_DIR", test_uploads)
    monkeypatch.setattr(settings, "DEMO_UPLOAD_DIR", test_demo)

    db_file = tmp_path / "test_findly.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    seed_demo_data(db)
    db.close()

    def override_get_db():
        s = TestingSessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()


def _make_png_bytes(rgb=(24, 24, 32)) -> bytes:
    img = Image.new("RGB", (120, 120), rgb)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_public_endpoints_and_demo_seed(client: TestClient):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "healthy"

    stats = client.get("/api/public/stats")
    assert stats.status_code == 200
    data = stats.json()
    assert data["total_lost"] >= 8
    assert data["total_found"] >= 8
    assert data["total_matches"] >= 5
    assert data["recovered_count"] >= 3

    locs = client.get("/api/locations")
    assert locs.status_code == 200
    assert len(locs.json()["locations"]) >= 8


def test_auth_registration_validation_and_login(client: TestClient):
    # Weak password rejected
    bad = client.post(
        "/api/auth/register",
        json={"name": "Test User", "email": "test@findly.edu", "password": "short"},
    )
    assert bad.status_code == 422

    # Valid registration
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Sam Carter",
            "email": "sam.carter@findly.edu",
            "password": "StrongPass123",
            "department": "Physics",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["role"] == "user"

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={"name": "Sam 2", "email": "sam.carter@findly.edu", "password": "StrongPass123"},
    )
    assert dup.status_code == 409

    # Login
    login = client.post(
        "/api/auth/login",
        json={"email": "sam.carter@findly.edu", "password": "StrongPass123"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["email"] == "sam.carter@findly.edu"

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200


def test_upload_validation_and_full_matching_claim_recovery_flow(client: TestClient):
    # Register owner and finder
    owner_res = client.post(
        "/api/auth/register",
        json={"name": "Owner One", "email": "owner1@findly.edu", "password": "Password123"},
    )
    owner_token = owner_res.json()["access_token"]
    owner_headers = {"Authorization": f"Bearer {owner_token}"}

    finder_res = client.post(
        "/api/auth/register",
        json={"name": "Finder One", "email": "finder1@findly.edu", "password": "Password123"},
    )
    finder_token = finder_res.json()["access_token"]
    finder_headers = {"Authorization": f"Bearer {finder_token}"}

    third_res = client.post(
        "/api/auth/register",
        json={"name": "Third Party", "email": "stranger@findly.edu", "password": "Password123"},
    )
    third_headers = {"Authorization": f"Bearer {third_res.json()['access_token']}"}

    # Reject invalid disguised non-image upload
    bad_upload = client.post(
        "/api/items/lost",
        headers=owner_headers,
        data={
            "title": "Fake Upload",
            "category": "Electronics",
            "description": "Testing bad upload payload",
            "location_id": "library",
            "location_name": "Central Library",
            "lost_at": datetime.now(timezone.utc).isoformat(),
        },
        files={"images": ("evil.png", b"not-a-real-png", "image/png")},
    )
    assert bad_upload.status_code == 400

    png = _make_png_bytes((20, 24, 34))
    now_iso = datetime.now(timezone.utc).isoformat()

    # Finder submits Found item with private secret detail
    found_res = client.post(
        "/api/items/found",
        headers=finder_headers,
        data={
            "title": "Matte Black Anker Powerbank",
            "category": "Electronics",
            "description": "Black portable USB-C battery pack found near reading desk.",
            "location_id": "library",
            "location_name": "Central Library",
            "location_detail": "3rd Floor Pod",
            "found_at": now_iso,
            "color": "Black",
            "brand": "Anker",
            "distinctive_characteristics": "Yellow lightning bolt sticker and serial 9942",
            "storage_location": "Library Security Desk",
            "finder_contact": "finder1@findly.edu",
        },
        files={"images": ("powerbank.png", png, "image/png")},
    )
    assert found_res.status_code == 201
    found_id = found_res.json()["item"]["id"]
    found_img_url = found_res.json()["item"]["image_urls"][0]

    # Verify uploaded image persists via DB StoredImage even if ephemeral container disk is wiped
    from app.config import settings
    uploaded_disk_file = settings.UPLOAD_DIR / found_img_url.split("/uploads/", 1)[1]
    assert uploaded_disk_file.exists()
    uploaded_disk_file.unlink()
    assert not uploaded_disk_file.exists()
    served = client.get(found_img_url)
    assert served.status_code == 200
    assert served.content == png

    # Privacy check: Owner viewing public found items must NOT see private fields
    found_list = client.get("/api/items/found", headers=owner_headers).json()
    target_found = next(f for f in found_list if f["id"] == found_id)
    assert target_found["distinctive_characteristics"] is None
    assert target_found["finder_contact"] is None

    # Owner submits matching Lost item
    lost_res = client.post(
        "/api/items/lost",
        headers=owner_headers,
        data={
            "title": "Black Anker Portable Powerbank",
            "category": "Electronics",
            "description": "Lost my black Anker USB-C portable battery pack in the library.",
            "location_id": "library",
            "location_name": "Central Library",
            "lost_at": now_iso,
            "color": "Black",
            "brand": "Anker",
            "distinctive_features": "Yellow lightning bolt sticker",
        },
        files={"images": ("lost_powerbank.png", png, "image/png")},
    )
    assert lost_res.status_code == 201
    lost_data = lost_res.json()
    assert len(lost_data["agent_timeline"]) >= 4
    matched_ids = [m for m in lost_data["matches"] if m["found_item_id"] == found_id]
    assert len(matched_ids) == 1
    match = matched_ids[0]
    assert match["confidence_score"] >= 75.0

    # Unauthorized third party CANNOT initiate claim on owner's match
    hijack = client.post("/api/claims", headers=third_headers, json={"match_id": match["id"]})
    assert hijack.status_code == 403

    # Owner starts claim -> receives sanitized questions (no expected_keywords leaked)
    claim_res = client.post("/api/claims", headers=owner_headers, json={"match_id": match["id"]})
    assert claim_res.status_code == 201
    claim = claim_res.json()
    assert len(claim["verification_questions"]) == 3
    for q in claim["verification_questions"]:
        assert "expected_keywords" not in q
        assert "9942" not in q["question"]

    # Owner answers verification questions
    verify_res = client.post(
        f"/api/claims/{claim['id']}/verify",
        headers=owner_headers,
        json={
            "answers": [
                {"id": "q_distinctive", "answer": "It has a yellow lightning bolt sticker and serial 9942"},
                {"id": "q_make_detail", "answer": "Anker black matte"},
                {"id": "q_context", "answer": "Central Library 3rd floor pod"},
            ]
        },
    )
    assert verify_res.status_code == 200
    # Must escalate to Awaiting Admin Review (never auto-released)
    assert verify_res.json()["status"] == "Awaiting Admin Review"

    # Admin reviews, approves, schedules, and marks recovered
    admin_login = client.post("/api/auth/demo-login", json={"role": "admin"})
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    admin_claims = client.get("/api/admin/claims", headers=admin_headers).json()
    target_claim = next(c for c in admin_claims if c["id"] == claim["id"])
    assert target_claim["ai_verification_score"] >= 70.0
    assert target_claim["flagged_suspicious"] is False

    approve = client.post(
        f"/api/admin/claims/{claim['id']}/decision",
        headers=admin_headers,
        json={"decision": "approve", "admin_notes": "Verified sticker and serial."},
    )
    assert approve.status_code == 200
    assert approve.json()["status"] == "Approved"
    assert approve.json()["handover_code"].startswith("FND-")

    recover = client.post(
        f"/api/admin/claims/{claim['id']}/decision",
        headers=admin_headers,
        json={"decision": "recover", "admin_notes": "Picked up at desk."},
    )
    assert recover.status_code == 200
    assert recover.json()["status"] == "Recovered"

    # Notifications arrived for owner
    notifs = client.get("/api/notifications", headers=owner_headers).json()
    assert len(notifs) >= 3
    unread = client.get("/api/notifications/unread-count", headers=owner_headers).json()
    assert unread["unread_count"] >= 1
    client.post("/api/notifications/read-all", headers=owner_headers)
    assert client.get("/api/notifications/unread-count", headers=owner_headers).json()["unread_count"] == 0


def test_admin_reports_pagination_and_weights(client: TestClient):
    admin_token = client.post("/api/auth/demo-login", json={"role": "admin"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Non-admin blocked from admin routes
    user_token = client.post("/api/auth/demo-login", json={"role": "user"}).json()["access_token"]
    assert client.get("/api/admin/overview", headers={"Authorization": f"Bearer {user_token}"}).status_code == 403

    overview = client.get("/api/admin/overview", headers=headers)
    assert overview.status_code == 200
    assert overview.json()["kpis"]["total_lost"] >= 8

    reports = client.get("/api/admin/reports?page=1&page_size=5", headers=headers)
    assert reports.status_code == 200
    assert len(reports.json()["items"]) == 5
    assert reports.json()["total"] >= 16

    weights_res = client.put(
        "/api/admin/weights",
        headers=headers,
        json={
            "image_similarity": 0.35,
            "description_similarity": 0.25,
            "category_attributes": 0.20,
            "location_proximity": 0.10,
            "time_proximity": 0.10,
        },
    )
    assert weights_res.status_code == 200
    assert round(sum(weights_res.json()["weights"].values()), 2) == 1.0
