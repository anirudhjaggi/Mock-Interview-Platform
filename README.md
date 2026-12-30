# HireReady — AI Mock Interview Platform

An end-to-end, AI-powered mock interview platform that lets candidates upload a resume, conduct **real-time voice interviews** with an AI interviewer, and receive **structured multi-agent feedback reports** with scores and full transcripts.

- **Frontend (`ai_interview/`):** Next.js 15 (App Router, React 19, TypeScript, Tailwind CSS v4)
- **Backend (`new_backend/`):** FastAPI (Python 3.12+)
- **Database & Auth:** Supabase (PostgreSQL + Auth + Row Level Security)
- **Voice AI:** Ultravox (real-time speech-to-speech)
- **LLM Evaluation & Resume Parsing:** Groq API (with automatic model fallback)

---

## Table of Contents

- [Key Features](#key-features)
- [Architecture & Project Flow](#architecture--project-flow)
- [Project Structure](#project-structure)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Complete Local Setup](#complete-local-setup)
  - [1. Clone the Repository](#1-clone-the-repository)
  - [2. Set Up Supabase Database & Auth](#2-set-up-supabase-database--auth)
  - [3. Configure & Run the Backend](#3-configure--run-the-backend)
  - [4. Configure & Run the Frontend](#4-configure--run-the-frontend)
- [Environment Variables Reference](#environment-variables-reference)
- [Frontend Routes](#frontend-routes)
- [Backend API Reference](#backend-api-reference)
- [Database Schema Overview](#database-schema-overview)
- [Running Tests & Quality Checks](#running-tests--quality-checks)
- [Troubleshooting & Notes](#troubleshooting--notes)
- [Security Checklist](#security-checklist)

---

## Key Features

- **Authentication:** Email/password signup, login, password reset, and Google OAuth powered by Supabase Auth.
- **Resume-Aware Interview Setup:** Optional PDF resume upload parsed with `PyPDF2` + Groq LLM into structured JSON (`personal_info`, `skills`, `experience`, `projects`, `education`) to auto-fill candidate details and personalize questions.
- **Real-Time Voice Interviews:** Live speech-to-speech sessions over Ultravox (`ultravox-client` SDK), featuring mic mute/unmute, live transcript streaming, elapsed timer, and leave-session confirmation.
- **Automated Multi-Agent Evaluation:** When an interview ends, a FastAPI background task fetches the finalized Ultravox transcript and evaluates it with Groq across three expert personas:
  - **Agent 1 — Technical Depth:** Technical correctness, problem-solving, and concept mastery.
  - **Agent 2 — Communication Clarity:** Structure, explanation quality, and clarity.
  - **Agent 3 — Confidence & Delivery:** Tone, fluency, confidence, and hesitation.
- **Feedback Reports & Printable PDF View:** Displays overall and category scores (`problem_solving`, `communication`, `technical_depth`, `adaptability`), strengths, areas to improve, actionable next steps, full conversation transcript, and browser print-to-PDF support.
- **Progress Dashboard:** Track average score, total completed sessions, filter by status (`all`, `evaluated`, `processing`, `scheduled`), jump into pending/completed reports, and delete records.

---

## Architecture & Project Flow

### System & Folder Architecture

```mermaid
flowchart LR
    subgraph User["Browser (User)"]
        UI["Next.js App\n(localhost:3000)"]
        Mic["Microphone & Speakers"]
    end

    subgraph Frontend["ai_interview/ (Next.js 15)"]
        Pages["App Router Pages\n(/, /dashboard, /interview/[id], /feedback)"]
        Proxy["Next.js API Rewrite\n(/api/* -> 127.0.0.1:8000/api/*)"]
        SupaClient["Supabase JS Client\n(Auth & Session)"]
        UVClient["UltravoxSession SDK"]
    end

    subgraph Backend["new_backend/ (FastAPI :8000)"]
        Main["main.py\n(CORS & Lifespan)"]
        Routers["routers/\nhealth | interviews | voice | evaluations"]
        Services["services/\ninterview_service | voice_service | session_manager"]
        GroqMod["groq_integration.py\n(Resume Parser & Evaluator)"]
        DBMod["database.py & config.py\n(Service Role Client)"]
    end

    subgraph External["External Services"]
        Supabase[("Supabase\nPostgres + Auth + RLS")]
        Ultravox["Ultravox Voice AI\n(REST & WebSocket)"]
        Groq["Groq LLM API"]
    end

    UI --> Pages
    Pages --> SupaClient --> Supabase
    Pages --> Proxy --> Main --> Routers
    Routers --> Services
    Routers --> GroqMod --> Groq
    Routers --> DBMod --> Supabase
    Services --> GroqMod
    Services --> DBMod
    Services --> Ultravox
    Mic <--> UVClient <--> Ultravox
    Pages --> UVClient
```

### End-to-End Interview Lifecycle

```mermaid
sequenceDiagram
    actor U as Candidate
    participant FE as Next.js Frontend
    participant BE as FastAPI Backend
    participant DB as Supabase (DB & Auth)
    participant G as Groq LLM
    participant UV as Ultravox Voice AI

    U->>FE: Sign up / Sign in (Email or Google)
    FE->>DB: Supabase Auth session
    DB-->>FE: Authenticated user + auto-created profile

    opt Optional Resume Upload
        U->>FE: Upload PDF resume
        FE->>BE: POST /api/parse-resume
        BE->>G: Extract structured JSON from PDF text
        G-->>BE: Parsed skills, experience, projects
        BE-->>FE: Auto-filled candidate details
    end

    U->>FE: Schedule interview (role, company, type)
    FE->>BE: POST /api/schedule-interview
    BE->>DB: Insert interview (status: "scheduled")
    DB-->>FE: Redirect to /interview/[id]

    U->>FE: Click "Start Interview"
    FE->>BE: POST /api/start-voice-session
    BE->>UV: Create call with system prompt & resume context
    UV-->>BE: joinUrl + callId
    BE->>DB: Update status to "in_progress"
    BE-->>FE: Return joinUrl
    FE->>UV: Connect UltravoxSession (live audio)

    loop Live Voice Conversation
        U<<->>UV: Real-time speech + transcripts
    end

    U->>FE: Click "End Call"
    FE->>BE: POST /api/stop-interview
    BE->>DB: Set status to "processing"
    BE-->>FE: Processing started (FE polls status)

    Note over BE,G: Background evaluation task
    BE->>UV: Fetch finalized transcript (with retries)
    BE->>DB: Save transcript to transcripts table
    BE->>G: Run 3-agent structured evaluation
    G-->>BE: Scores + detailed feedback JSON
    BE->>DB: Upsert evaluation & set status to "evaluated"

    FE->>BE: Poll GET /api/interview/[id]
    BE-->>FE: Status = "evaluated"
    FE-->>U: Redirect to /interview/[id]/feedback
```

---

## Project Structure

```text
Mock-Interview-Platform/
├── README.md                          # Project overview, setup & architecture guide
├── .gitignore                         # Ignores .env*, venv/, node_modules/, .next/
│
├── ai_interview/                      # Frontend — Next.js 15 App Router
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── layout.tsx             # Centered auth layout
│   │   │   ├── sign_in/page.tsx       # Login page
│   │   │   └── sign_up/page.tsx       # Registration page
│   │   ├── (root)/
│   │   │   ├── layout.tsx             # Main layout with Navbar
│   │   │   └── page.tsx               # Home / CTA + 4 most recent interviews
│   │   ├── dashboard/page.tsx         # Stats, filters, interview history & delete modal
│   │   ├── interview/
│   │   │   ├── page.tsx               # Static demo/placeholder UI (not API-wired)
│   │   │   └── [id]/
│   │   │       ├── page.tsx           # Live Ultravox voice interview session
│   │   │       └── feedback/page.tsx  # Evaluation report, transcript & PDF print
│   │   ├── globals.css                # Tailwind v4 styles & theme variables
│   │   └── layout.tsx                 # Root HTML, Mona Sans font, Toaster
│   ├── components/
│   │   ├── AuthForm.tsx               # Email/password, Google OAuth & password reset
│   │   ├── DisplayTechIcons.tsx       # Tech stack icon badges
│   │   ├── FormField.tsx              # Reusable react-hook-form field wrapper
│   │   ├── InterviewCard.tsx          # Recent interview summary card
│   │   ├── Navbar.tsx                 # Responsive top nav & auth controls
│   │   ├── ResumeUploadDialog.tsx     # Setup modal (type, role, company, PDF upload)
│   │   └── ui/                        # Radix/shadcn primitives (button, dialog, input, etc.)
│   ├── constants/index.ts             # Icon mappings & cover asset lists
│   ├── lib/
│   │   ├── api.ts                     # Backend REST API helper (/api/*)
│   │   ├── supabase.ts                # Browser Supabase client
│   │   └── utils.ts                   # cn() helper & asset utilities
│   ├── public/                        # Images, icons, cover art & background videos
│   ├── next.config.ts                 # Proxies /api/* -> http://127.0.0.1:8000/api/*
│   ├── package.json
│   └── .env.local                     # Local frontend env vars (gitignored)
│
└── new_backend/                       # Backend — Python FastAPI API
    ├── main.py                        # FastAPI app, CORS, lifespan & routers
    ├── config.py                      # Env settings, Supabase client & system prompts
    ├── database.py                    # Supabase CRUD helper functions
    ├── models.py                      # Pydantic request/response schemas
    ├── groq_integration.py            # Groq LLM resume parser & 3-agent evaluator
    ├── ultravox_client.py             # Async WebSocket client for Ultravox
    ├── schema.sql                     # Full Supabase DB schema, views, trigger & RLS
    ├── update_db.py                   # One-off DB migration helper (agent/voice rename)
    ├── requirements.txt               # Python dependencies
    ├── pytest.ini                     # Pytest configuration
    ├── .env.example                   # Template for backend environment variables
    ├── .env                           # Local backend env vars (gitignored)
    ├── routers/
    │   ├── health.py                  # GET /api/health
    │   ├── interviews.py              # CRUD & listing endpoints
    │   ├── voice.py                   # Ultravox call lifecycle & audio WebSocket
    │   └── evaluations.py             # Resume parsing, transcripts & evaluations
    ├── services/
    │   ├── interview_service.py       # Post-call background transcript + evaluation job
    │   ├── voice_service.py           # Ultravox REST helpers (create call, fetch transcript)
    │   └── session_manager.py         # In-memory active session registry
    └── tests/                         # Pytest suite (config, DB, endpoints, Groq, Ultravox, WS)
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js `15.5.2` (Turbopack), React `19.1.0`, TypeScript `5`, Tailwind CSS `v4`, Radix UI, Lucide Icons, React Hook Form + Zod, Sonner, Day.js |
| **Backend** | FastAPI `>=0.104.0`, Uvicorn, Pydantic v2, `pydantic-settings`, `httpx`, `websockets`, `PyPDF2`, `python-multipart` |
| **Voice AI** | Ultravox REST API & `ultravox-client` `0.5.0` |
| **LLM** | Groq Python SDK (`openai/gpt-oss-120b` default, with fallbacks to `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`, and `llama-3.3-70b-versatile`) |
| **Database & Auth** | Supabase (PostgreSQL, Auth, Row Level Security) |
| **Testing** | Pytest & `pytest-asyncio` (backend), ESLint (frontend) |

---

## Prerequisites

Before running locally, make sure you have:

- **Node.js** 18+ (20+ recommended) and **npm**
- **Python** 3.12+
- A **Supabase** project (URL, Anon Key, and **Service Role Key**)
- An **Ultravox** API key — [Ultravox Dashboard](https://app.ultravox.ai)
- A **Groq** API key — [Groq Console](https://console.groq.com)
- A working microphone (for live voice interviews in the browser)

---

## Complete Local Setup

### 1. Clone the Repository

```bash
git clone https://github.com/anirudhjaggi/Mock-Interview-Platform.git
cd Mock-Interview-Platform
```

### 2. Set Up Supabase Database & Auth

1. Open your Supabase project dashboard and go to **SQL Editor**.
2. Copy the full contents of [`new_backend/schema.sql`](new_backend/schema.sql) and run it.
   > **Warning:** `schema.sql` drops and recreates all tables and views — use it for initial setup or a full reset only.
3. This creates:
   - Tables: `users`, `candidates`, `interviews`, `transcripts`, `evaluations`
   - Views: `interview_summaries`, `interview_details`
   - Trigger: `on_auth_user_created` (automatically creates a `public.users` row whenever someone signs up via Supabase Auth)
   - Row Level Security (RLS) policies on all tables
4. *(Optional — Google Sign-In):* Under **Authentication → Providers → Google**, enable Google OAuth and add `http://localhost:3000/` to your allowed **Redirect URLs**.

### 3. Configure & Run the Backend

Open **Terminal 1**:

```bash
cd new_backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

Create `new_backend/.env` (you can start from `new_backend/.env.example`):

```ini
ULTRAVOX_API_KEY=your_ultravox_api_key
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
GROQ_API_KEY=your_groq_api_key

# Optional overrides
GROQ_MODEL=openai/gpt-oss-120b
PORT=8000
```

Start the FastAPI development server:

```bash
uvicorn main:app --reload --port 8000
```

Verify it is running:
- Health check: `http://localhost:8000/api/health`
- Interactive Swagger docs: `http://localhost:8000/docs`

### 4. Configure & Run the Frontend

Open **Terminal 2** (keep the backend running in Terminal 1):

```bash
cd ai_interview
npm install
```

Create `ai_interview/.env.local`:

```ini
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

> Never put `SUPABASE_SERVICE_ROLE_KEY`, `ULTRAVOX_API_KEY`, or `GROQ_API_KEY` in `ai_interview/.env.local`.

Start the Next.js development server:

```bash
npm run dev
```

Open **`http://localhost:3000`** in your browser. All `/api/*` requests from the frontend are automatically proxied to `http://127.0.0.1:8000/api/*` by `ai_interview/next.config.ts`.

---

## Environment Variables Reference

### Backend (`new_backend/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `ULTRAVOX_API_KEY` | Yes | `""` | API key for creating Ultravox calls and fetching call transcripts. |
| `SUPABASE_URL` | Yes | `""` | Your Supabase project URL. |
| `SUPABASE_KEY` | Yes | `""` | Supabase anon/publishable key (used as fallback if service role key is unset). |
| `SUPABASE_SERVICE_ROLE_KEY` | Strongly recommended | `""` | Required to bypass RLS for backend operations (`interviews`, `transcripts`, `evaluations`). Keep strictly server-side. |
| `GROQ_API_KEY` | Yes | `""` | API key for resume JSON extraction and post-interview evaluations. |
| `GROQ_MODEL` | No | `openai/gpt-oss-120b` | Primary Groq model; falls back automatically if unavailable. |
| `PORT` | No | `8000` | Port logged by the backend (keep aligned with `next.config.ts`). |

### Frontend (`ai_interview/.env.local`)

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Your Supabase project URL (exposed to the browser). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Your Supabase anon/publishable key (safe for browser use with RLS). |

---

## Frontend Routes

| Route | Description |
| --- | --- |
| `/` | Landing page with hero CTA and the user's 4 most recent interviews. |
| `/sign_in` | Sign in with email/password, password reset modal, or Google OAuth. |
| `/sign_up` | Create a new account via email/password or Google OAuth. |
| `/dashboard` | Performance KPIs, filterable interview history table, report links, and delete confirmation. |
| `/interview/[id]` | Live voice interview room powered by Ultravox (mic controls, live transcript, timer, processing overlay). |
| `/interview/[id]/feedback` | Complete evaluation report: overall & category scores, 3-agent feedback, strengths, improvements, next steps, full transcript, and Print/PDF export. |
| `/interview` | Static UI prototype (not connected to the backend API). |

---

## Backend API Reference

### Health
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{ "status": "ok", "timestamp": "..." }`. |

### Interviews
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/schedule-interview` | Creates a new interview record in Supabase (`status: "scheduled"`). |
| `GET` | `/api/interviews?userId=&email=` | Fetches matching rows from the `interview_summaries` view. |
| `GET` | `/api/interview/{interview_id}` | Returns interview metadata, transcripts, and evaluation object. |
| `PATCH` | `/api/interview/{interview_id}` | Partially updates an interview record. |
| `DELETE` | `/api/interview/{interview_id}` | Deletes an interview and its child evaluations and transcripts. |

### Voice Sessions & Real-Time Audio
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/start-voice-session` | Creates an Ultravox call with role/resume prompt and returns `joinUrl` & `callId`. |
| `POST` | `/api/create-call` | Legacy helper to create an Ultravox call with the default system prompt. |
| `POST` | `/api/stop-interview` | Stops any active session, sets status to `processing`, and triggers background evaluation. |
| `POST` | `/api/webhooks/call-ended` | Webhook handler to fetch/store transcripts and mark a call completed. |
| `WS` | `/api/audio-stream/{interview_id}` | WebSocket endpoint to forward raw binary audio chunks to an active Ultravox client. |

### Resume Parsing, Transcripts & Evaluations
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/parse-resume` | Accepts a `.pdf` upload (`multipart/form-data`), extracts text via `PyPDF2`, and returns structured JSON from Groq. |
| `POST` | `/api/save-transcript` | Saves a single transcript entry to Supabase. |
| `POST` | `/api/save-evaluation` | Manually saves evaluation scores and marks interview `evaluated`. |
| `POST` | `/api/evaluate-interview` | Triggers immediate Groq evaluation for a supplied transcript and upserts the result. |

Full interactive request/response schemas are available at `http://localhost:8000/docs`.

---

## Database Schema Overview

```mermaid
erDiagram
    users ||--o{ candidates : creates
    users ||--o{ interviews : owns
    interviews ||--o{ transcripts : records
    interviews ||--o| evaluations : produces

    users {
        uuid id PK "auth.users(id)"
        varchar email UK
        varchar full_name
        varchar company_name
        timestamp created_at
    }

    candidates {
        bigint id PK
        uuid created_by FK
        varchar email
        varchar name
        text resume_url
    }

    interviews {
        bigint id PK
        uuid created_by FK
        varchar candidate_name
        varchar candidate_email
        varchar role
        varchar interview_type
        varchar voice
        varchar agent_name
        varchar status "scheduled | in_progress | processing | completed | evaluated"
        varchar call_id UK
        text resume
        int duration_seconds
    }

    transcripts {
        bigint id PK
        bigint interview_id FK
        varchar call_id
        varchar speaker
        text transcript
        text summary
    }

    evaluations {
        bigint id PK
        bigint interview_id FK, UK
        numeric problem_solving
        numeric communication
        numeric technical_depth
        numeric adaptability
        numeric overall_score
        text full_report
        text groq_feedback
    }
```

Two read views simplify dashboard and detail queries:
- `interview_summaries` — Joins `interviews` with `evaluations` for dashboard/list views.
- `interview_details` — Complete single-interview projection including resume, notes, and evaluation text.

---

## Running Tests & Quality Checks

### Backend (Pytest)
```bash
cd new_backend
python -m pytest tests/
```

### Frontend (Lint & Production Build)
```bash
cd ai_interview
npm run lint
npm run build
```

---

## Troubleshooting & Notes

- **Port mismatch:** `ai_interview/next.config.ts` proxies `/api/*` to `http://127.0.0.1:8000/api/*`. If you change the backend port, update `next.config.ts` to match.
- **Interview type prompt matching:** The setup dialog (`ResumeUploadDialog.tsx`) offers `"Technical"`, `"Behavioural"`, `"HR"`, and `"Mixed"`, while `new_backend/config.py` defines prompt templates for `"Technical"`, `"HR"`, `"Behavioral"` (US spelling), and `"Other"`. Until aligned, `"Behavioural"` and `"Mixed"` fall back to the generic `INTERVIEW_SYSTEM_PROMPT`.
- **Evaluation stuck or marked `completed` without scores:** Short calls with empty or minimal transcripts won't generate an evaluation (check backend logs for `[Process]` and `[Groq]` entries).
- **RLS errors on backend writes:** Ensure `SUPABASE_SERVICE_ROLE_KEY` is set in `new_backend/.env`.
- **Browser microphone issues:** Confirm browser mic permissions are granted on `http://localhost:3000`.
- **Groq model errors:** Set `GROQ_MODEL` in `new_backend/.env` to any currently available Groq JSON-capable model; `groq_integration.py` also cycles through fallback models automatically.

---

## Security Checklist

- Keep `new_backend/.env` and `ai_interview/.env.local` out of Git (already covered by `.gitignore`).
- Never expose `SUPABASE_SERVICE_ROLE_KEY`, `ULTRAVOX_API_KEY`, or `GROQ_API_KEY` in frontend code or `NEXT_PUBLIC_*` variables.
- Rotate any API keys immediately if they are ever committed or shared publicly.
- Restrict CORS `allow_origins` in `new_backend/main.py` before deploying to production (currently set to `["*"]` for local development).
