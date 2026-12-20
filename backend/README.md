# MentorLink Backend Service

Core REST API for **MentorLink** (`SE-SEP2026-Team-002`), built using **Flask**, **SQLAlchemy**, and **PostgreSQL**.

---

## 🛠️ Quickstart

### 1. Create and Activate a Virtual Environment

```bash
# In Linux / WSL / macOS:
cd backend
python3 -m venv venv
source venv/bin/activate

# In Windows PowerShell:
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
```

### 2. Install Dependencies

```bash
pip install -r requirements-dev.txt   # app + test tools (use requirements.txt for production)
```

### 3. Environment Configuration

Copy the sample environment file:
```bash
cp .env.example .env
```
By default, `USE_SQLITE_FALLBACK=true` allows running the app immediately with a local SQLite database even if PostgreSQL is not installed locally.

To connect to your PostgreSQL instance, update `DATABASE_URL` in `.env`:
```env
DATABASE_URL=postgresql+psycopg2://<user>:<password>@localhost:5432/mentorlink_db
```

For Google sign-in/sign-up, create a Web OAuth client ID in Google Cloud Console → APIs & Services → Credentials. Add `http://localhost:5173` as an authorized JavaScript origin, then set these values in `.env`:

```env
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_ALLOWED_DOMAIN=iitm.ac.in
```

The frontend reads the public client ID from `GET /api/auth/google/config`. No Google client secret is required for the ID-token flow.

For Spark and the AI features (session prep, session plan, study guides, transcript analysis, report summaries), set at least one AI key. Keys are never sent to the browser. Free options work: for example an OpenRouter key alone is enough.

```env
OPENROUTER_API_KEY=your-key
OPENROUTER_MODELS=z-ai/glm-5.3:free,google/gemma-4-31b-it:free,nvidia/nemotron-3-ultra-550b-a55b:free
GROQ_API_KEY=            # optional second free provider
ANTHROPIC_API_KEY=       # optional, paid
```

Providers are tried in `AI_CHAIN` order (default `anthropic,openrouter,groq,gemini,custom`) and any provider without a key is skipped. Within a provider the models are tried left to right. If a model is rate-limited, down, or returns an unusable reply, the next model is used, then the next provider. Each provider has its own limits, so adding a second free provider (Groq or Gemini) keeps AI working when the first one's daily quota runs out. The backend log shows which model answered, and `GET /api/health` lists the active providers. See `.env.example` for every setting.

### 4. Apply Migrations and Run the Development Server

```bash
python -m flask --app run.py db upgrade
python run.py
```
`run.py` also applies pending migrations automatically when using the local SQLite fallback.
The server will start on **http://127.0.0.1:8000** (matching the Vite frontend `/api` and `/socket.io` proxies).

`run.py` serves the REST API and the real-time chat WebSocket (Socket.IO). Debug mode and
network exposure are opt-in: set `FLASK_DEBUG=1` for the debugger/reloader and `HOST=0.0.0.0`
to listen on all interfaces. The server refuses to start without `SECRET_KEY` and
`JWT_SECRET_KEY`, and refuses the `.env.example` placeholders when `FLASK_ENV=production`.

For production, run a real server (one worker, because chat rooms live in process memory):

```bash
gunicorn -w 1 -k gthread --threads 50 -b 0.0.0.0:8000 run:app
```

### 5. Optional: Seed Demo Data

```bash
python seed_demo.py
```

Demo password: `DemoPass123`. Seeded emails follow `firstname.lastname@mentorlink.local`.

| Role | Email |
|---|---|
| Admin | `admin@mentorlink.local` |
| Student | `aditi.rao@mentorlink.local` |
| Student | `karan.malhotra@mentorlink.local` |
| Student | `aarav.sharma@mentorlink.local` |
| Student | `diya.patel@mentorlink.local` |
| Student | `rohan.mehta@mentorlink.local` |
| Student | `ananya.nair@mentorlink.local` |
| Student | `kabir.singh@mentorlink.local` |
| Student | `meera.iyer@mentorlink.local` |
| Student | `arjun.reddy@mentorlink.local` |
| Mentor | `vikram.shah@mentorlink.local` |
| Mentor | `ishaan.gupta@mentorlink.local` |
| Mentor | `neha.verma@mentorlink.local` |
| Mentor | `sanjay.rao@mentorlink.local` |
| Mentor | `priya.menon@mentorlink.local` |

The seed creates a pending allotment and one active mentorship with sessions, messages, and progress updates.

---

## 🩺 Health Check Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | GET | System liveness, uptime, and environment check |
| `/api/health/db` | GET | Database connection ping (`SELECT 1`), latency, and pool status |

---

## 📚 API Documentation

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/docs` | GET | Swagger UI for exploring and calling the API |
| `/api/openapi.json` | GET | OpenAPI 3.0.3 document as JSON |
| `/api/openapi.yaml` | GET | OpenAPI 3.0.3 document as YAML |

All documentation endpoints are also available under `/api/v1`. For example, open **http://127.0.0.1:8000/api/docs** after starting the server.

---

## 🤝 Student-Led Mentorship Requests

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/v1/mentors` | GET | Browse verified active mentors with capacity, shared skills, and request state |
| `/api/v1/students/me/mentorship-requests` | GET | List the signed-in student's request history |
| `/api/v1/students/me/mentorship-requests` | POST | Submit a request to a selected mentor |
| `/api/v1/mentors/me/mentorship-requests` | GET | List incoming and decided requests for the signed-in mentor |
| `/api/v1/mentorship-requests/{id}/mentor-decision` | POST | Mentor accepts or declines a request |

The workflow is `pending_mentor` → `approved` or `rejected`. When the mentor accepts, the mentorship becomes active straight away and the mentor's active mentee count increases.

---

## ✨ Spark and mentoring drafts

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/v1/assistant/chat` | POST | Spark answers from the selected mentorship dossier |
| `/api/v1/dashboard/me/skill-bridge` | GET | Skill radar for the signed-in pair |
| `/api/v1/mentorships/{id}/skill-bridge-visibility` | POST | Mentor shows or hides the radar on the student dashboard |
| `/api/v1/mentorships/{id}/session-prep/ai-draft` | POST | Draft a session-prep message and questions |
| `/api/v1/mentorships/{id}/session-plan/ai-suggest` | POST | Mentor-only next-session title, objective, and agenda |
| `/api/v1/mentorships/{id}/study-guides/ai-suggest` | POST | Mentor-only study-guide suggestions |
| `/api/v1/mentorships/{id}/transcript/ai-analyze` | POST | Mentor-only transcript analysis (strengths, gaps, milestones, lessons) |

These AI routes need at least one AI provider key (see setup above); without one they return 503. Spark only uses the selected pair; it does not send another student's notes to the model.

---

## 🗄️ Database Migrations (Flask-Migrate)

```bash
# Create a new migration after editing models
python -m flask --app run.py db migrate -m "Description of model changes"

# Apply migrations to database
python -m flask --app run.py db upgrade

# Roll back the latest migration
python -m flask --app run.py db downgrade
```

Schema migrations are committed in `migrations/versions/`, including the mentorship request workflow fields.

---

## 🧪 Running Tests

```bash
pytest tests/ -v
```

