# FINDLY — AI-Powered Lost & Found Intelligence Platform

> **"Lost something? We'll find it."**

FINDLY is a full-stack, multi-agent AI lost-and-found intelligence platform with a high-contrast Neo-Brutalist editorial interface. Built for universities, campuses, public venues, and large events, it replaces manual lost-and-found registers with visual/semantic matching, interactive campus location proximity, private ownership verification, in-app notifications, and human-in-the-loop administrator recovery coordination.

---

## Key Capabilities

- **5-Agent Autonomous Workflow** (with live execution trace):
  1. **Intake Agent (`AG-01`)** — Validates submissions, normalizes descriptions, extracts colors/brands/semantic tokens, and identifies missing details.
  2. **Image Intelligence Agent (`AG-02`)** — Uses Gemini Vision (`GEMINI_API_KEY` when configured) or an offline deterministic Pillow CV analyzer (perceptual `dHash` + RGB color histogram + foreground hue classification).
  3. **Matchmaking Agent (`AG-03`)** — Computes configurable weighted scores across Image Similarity (30%), Semantic Description (25%), Category & Attributes (20%), Campus Location Proximity (15%), and Time Proximity (10%).
  4. **Ownership Verification Agent (`AG-04`)** — Generates non-leaking challenge questions from sealed finder metadata, evaluates claimant responses, and flags suspicious claims for administrator review.
  5. **Recovery Coordinator Agent (`AG-05`)** — Manages claim transitions (`Potential Match` → `Verification In Progress` → `Awaiting Admin Review` → `Approved` / `Rejected` → `Recovery Scheduled` → `Recovered`), issues handover codes, and sends real-time notifications.
- **Privacy & Human-in-the-Loop Governance**:
  - Public reports hide finder private characteristics (`distinctive_characteristics`) and contact details.
  - AI match confidence is explicitly framed as a recommendation—never proof of ownership.
  - Physical release always requires administrator review and approval.
- **Interactive Campus Sector Map**: Searchable SVG campus map calculating building-to-building proximity.
- **Editorial Admin Operations Console**: KPI metrics, Recharts analytics, Claim Verification Queue, searchable/sortable/paginated All Reports table, live Matchmaking weight sliders, user management, and agent audit feed.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide React, Recharts, React Router
- **Backend**: Python FastAPI, SQLAlchemy ORM, SQLite, Pydantic, Pillow, PyJWT, PBKDF2-SHA256

---

## Installation & Startup Instructions

### Prerequisites
- Python 3.11+
- Node.js 20+ and npm

### 1. Environment Configuration (Optional)

```bash
cp .env.example .env
```

> **Zero Paid APIs Required:** FINDLY runs out-of-the-box locally without any API keys using its built-in Pillow computer vision + semantic NLP engine. Setting `GEMINI_API_KEY` in `.env` enables Gemini Vision analysis automatically.

### 2. Backend Setup & Startup

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

On startup, FastAPI automatically creates `backend/findly.db`, ensures sample item images exist in `backend/uploads/demo/`, and seeds realistic demo records (10 lost items, 9 found items, AI-computed matches, pending claims, and completed recoveries).

### 3. Frontend Setup & Startup

In a second terminal:

```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Open **http://127.0.0.1:5173** in your browser.

---

## Demo Access

The sign-in page (`/auth`) provides **one-click Demo Login buttons** for live demonstrations:

- **Demo User (Maya Patel)** (`maya.patel@findly.edu`, role: `user`) — owns active lost reports and AI matches ready for private verification.
- **Demo Admin (Jordan Vance)** (`admin@findly.edu`, role: `admin`) — full access to `/admin` governance console, claim review queue, analytics charts, and weight tuning.

You can also register a new account via `/auth?mode=register` (requires an 8+ character password containing letters and numbers).

---

## Automated Tests & Build Verification

Backend test suite:
```bash
cd backend
.\.venv\Scripts\python -m pytest -v
```

Frontend typecheck & production build:
```bash
cd frontend
npx tsc -b && npm run build
```
