# FINDLY Architecture Documentation

## System Overview

FINDLY uses a clean client-server architecture with a modular multi-agent orchestration layer in the FastAPI backend and a responsive React/TypeScript SPA frontend.

```
[ React + Vite Frontend (Port 5173) ]
       │  REST (JSON + Multipart Images)
       ▼
[ FastAPI API Gateway (Port 8000) ]
  ├── Auth & RBAC (JWT + PBKDF2-SHA256)
  ├── Privacy-Preserving Serializers
  ├── Multi-Agent Orchestrator
  │     ├── Agent 1: Intake Agent
  │     ├── Agent 2: Image Intelligence Agent (Gemini Vision or Pillow dHash + Histogram)
  │     ├── Agent 3: Matchmaking Agent (Configurable 5-signal weighted engine)
  │     ├── Agent 4: Ownership Verification Agent (Private challenge & evaluation)
  │     └── Agent 5: Recovery Coordinator Agent (Notifications, handover, audit log)
  └── SQLAlchemy ORM ──► SQLite (findly.db) + Local Uploads (/uploads)
```

## Privacy & Security Guarantees

1. **Sealed Metadata Isolation**: `FoundItem.distinctive_characteristics` and `FoundItem.finder_contact` are stripped by `serializers.py` for all non-admin, non-finder viewers.
2. **Challenge Question Sanitization**: `OwnershipVerificationAgent.sanitize_questions_for_claimant()` removes `expected_keywords` and `expected_raw` before returning questions to claimants.
3. **Claim Authorization**: Only the `LostItem` owner (or an `admin`) can initiate a claim on a `MatchRecord`.
4. **Human-in-the-Loop Release**: Claim submission always transitions to `Awaiting Admin Review`. No item is ever marked `Approved` or `Recovered` without explicit administrator action.
5. **Upload Hardening**: Image uploads enforce extension allowlists, MIME allowlists, 5 MB file limits, UUID filenames, and `PIL.Image.verify()` payload validation.
