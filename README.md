# MentorLink

Course project for Software Engineering, September 2026. IIT Madras Online BS.

Team name is Tech Titans. Team code is SE-SEP2026-Team-002. This repository holds both the frontend (`frontend/`) and the backend API (`backend/`). Source: [SE-Team002/SE-SEP2026-Team-002](https://github.com/SE-Team002/SE-SEP2026-Team-002).

## Project overview

MentorLink is for BS Data Science students who want a mentor, and for alumni who take them on. A student writes what they need help with and sends a request to a mentor. When the mentor accepts, the mentorship becomes active straight away. A student can have only one active mentor at a time. Chat between a student and a mentor stays private, and admins cannot read it.

- **Students:** dashboard, profile and CV upload, mentor discovery with suggested mentors, requests, the active mentorship (sessions, progress, reallotment request), session prep, Join Session, skill radar, and real-time messages with attachments. The skill radar appears on the dashboard only after the mentor turns on **Show on dashboard**.
- **Mentors:** dashboard, profile and availability, incoming requests, mentees, sessions and progress reports, skill radar and task allocation, AI session-plan and study-guide drafts, and messages sorted by the latest message.
- **Admins:** dashboard and activity heatmap, connections, reallotments, mentors (add, verify, edit, suspend), users, reports and CSV/PDF export.

Mentor suggestions combine rule-based overlap (skills, goals, time slots) with text similarity from the `all-MiniLM-L6-v2` embedding model, computed on the backend.

Spark is the dashboard helper for students and mentors. It is grounded in the selected mentorship dossier and does not read another student's notes.

Email notifications are sent for every notification event. The UI has a light theme and a dark theme.

### Team

| Name | Roll number | What they do |
| --- | --- | --- |
| Karthikeyan K | 21f3000837 | Product manager |
| Vishal Paraji Autade | 23f2005206 | Backend |
| Samriddhi Kashyap | 23f1001623 | Frontend |
| Aman Sagar | 23f3001369 | Scrum master, testing |
| Vivek | 22f3002306 | Full stack, testing |

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, React Router, Axios, Socket.IO client |
| Backend | Python, Flask 3, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-JWT-Extended, Flask-SocketIO |
| Database | PostgreSQL, with a local SQLite fallback for development |
| Matching | sentence-transformers with `all-MiniLM-L6-v2` |
| AI features | Spark and mentoring drafts call configured providers (Anthropic, OpenRouter, Groq, Gemini, or another OpenAI-compatible service) from the backend |
| Email | SMTP, including Gmail app passwords. With `MAIL_ENABLED=false`, emails are written to the server log |
| Tests | pytest for the backend, Vitest and Testing Library for the frontend, ESLint |
| Deployment | Docker image that serves the built frontend, the API, and live chat with Gunicorn |

## Prerequisites

- Python 3.11 or 3.12
- Node.js 20 or newer, with npm
- Git
- Optional: PostgreSQL 14 or newer. Without it, the app uses a local SQLite database when `USE_SQLITE_FALLBACK=true`.
- Optional: Docker, for the container deployment
- Optional: an AI provider API key for Spark and AI drafts. The rest of the app runs without one.
- Optional: SMTP credentials for delivering email notifications

## Installation instructions

Clone the repository and enter it:

```bash
git clone https://github.com/SE-Team002/SE-SEP2026-Team-002.git
cd SE-SEP2026-Team-002
```

### Backend

Windows PowerShell:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env
```

Linux, macOS, or Git Bash:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
```

`requirements-dev.txt` includes the application dependencies and the test tools. Use `requirements.txt` for a production install.

### Frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm install
```

## Environment variable configuration

Copy `backend/.env.example` to `backend/.env` as shown above. The example file lists every backend setting. The main ones are:

| Variable | Purpose |
| --- | --- |
| `SECRET_KEY`, `JWT_SECRET_KEY` | Required secrets. The example placeholders work for local development. Production refuses those placeholders. Generate values with `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `DATABASE_URL` | PostgreSQL connection, for example `postgresql+psycopg2://postgres:postgres@localhost:5432/mentorlink_db` |
| `USE_SQLITE_FALLBACK` | `true` uses `backend/app/mentorlink_dev.db` when PostgreSQL is unavailable |
| `HOST`, `PORT` | Backend bind address and port. Defaults are `127.0.0.1` and `8000` |
| `CORS_ORIGINS` | Browser origins allowed to call the API directly |
| `FRONTEND_URL` | Public web address used in email links |
| `MAIL_ENABLED`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `MAIL_FROM_EMAIL` | Email delivery. Leave `MAIL_ENABLED=false` to print emails in the server log |
| `GOOGLE_CLIENT_ID`, `GOOGLE_ALLOWED_DOMAIN` | Google sign-in |
| `AI_CHAIN` | Order in which AI providers are tried |
| `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY` | AI provider keys. They stay on the server |
| `FLASK_ENV` | Set to `production` for a deployment |
| `FRONTEND_DIST` | Built frontend folder served by Flask in the container |

The frontend has `frontend/.env.example` with `VITE_API_URL=http://localhost:8000/api`. During local development the Vite server proxies `/api` and `/socket.io` to the backend on port 8000, so copying this file is optional.

Keep `.env` files out of version control. Do not put API keys in frontend environment files.

## Database setup and migrations

### SQLite

With `USE_SQLITE_FALLBACK=true` in `backend/.env`, no database server is required. `python run.py` creates the SQLite file and applies pending migrations.

### PostgreSQL

Create the database:

```sql
CREATE DATABASE mentorlink_db;
```

Set `DATABASE_URL` in `backend/.env` to match your PostgreSQL user, password, host, and database.

### Apply migrations

From `backend/`, with the virtual environment active:

```bash
python -m flask --app run.py db upgrade
```

Migration files are in `backend/migrations/versions/`.

Other migration commands:

```bash
python -m flask --app run.py db migrate -m "Description of model changes"
python -m flask --app run.py db downgrade
```

### Demo data

From `backend/`:

```bash
python seed_demo.py
```

The seed creates demo accounts, a pending allotment, and an active mentorship with sessions, messages, and progress updates.

## Frontend and backend execution commands

Start the backend from `backend/`, with the virtual environment active:

```bash
python run.py
```

The API runs at http://127.0.0.1:8000. Interactive API documentation is at http://localhost:8000/api/docs.

Start the frontend from `frontend/` in another terminal:

```bash
npm run dev
```

Open http://localhost:5173.

Production build of the frontend:

```bash
cd frontend
npm run build
```

The backend has to be running while you use the frontend.

## Testing instructions

Backend tests, from `backend/` with the virtual environment active:

```bash
python -m pytest tests/ -v
```

Frontend tests, lint, and type-checked build, from `frontend/`:

```bash
npm run test
npm run lint
npm run build
```

Health checks while the backend is running:

- http://127.0.0.1:8000/api/health
- http://127.0.0.1:8000/api/health/db

## Deployment instructions

The `Dockerfile` at the repository root builds the React app and serves it together with the API and live chat from one container. It was prepared for Google Cloud Run and runs anywhere Docker is available.

```bash
docker build -t mentorlink .
docker run -p 8080:8080 --env-file backend/.env -e FLASK_ENV=production mentorlink
```

Open http://localhost:8080.

Before a production deployment:

- Replace `SECRET_KEY` and `JWT_SECRET_KEY` with generated secrets.
- Set `FLASK_ENV=production`.
- Point `DATABASE_URL` at the production PostgreSQL database.
- Set `FRONTEND_URL` and `CORS_ORIGINS` to the public site address.
- Set `JWT_COOKIE_SECURE=true` when the site is served over HTTPS.
- Configure SMTP if notification emails should be delivered.
- Configure at least one AI provider key if Spark and AI drafts are required.

The container applies database migrations with `flask db upgrade` and starts one Gunicorn worker. One worker keeps live chat rooms, reminders, and rate limits in a single process.

Without Docker, build the frontend with `npm run build`, set `FRONTEND_DIST` to the `frontend/dist` folder, apply migrations, and run the backend with:

```bash
gunicorn -w 1 -k gthread --threads 50 -b 0.0.0.0:8000 run:app
```

Run that command from `backend/`. Gunicorn is intended for Linux hosts.

## Default test credentials

After `python seed_demo.py`, every demo account uses the password `DemoPass123`.

| Role | Email |
| --- | --- |
| Admin | `admin@mentorlink.local` |
| Student | `karan.malhotra@mentorlink.local` |
| Student | `rohan.mehta@mentorlink.local` |
| Student | `aditi.rao@mentorlink.local` |
| Student | `aarav.sharma@mentorlink.local` |
| Student | `diya.patel@mentorlink.local` |
| Student | `ananya.nair@mentorlink.local` |
| Student | `kabir.singh@mentorlink.local` |
| Student | `meera.iyer@mentorlink.local` |
| Student | `arjun.reddy@mentorlink.local` |
| Mentor | `ishaan.gupta@mentorlink.local` |
| Mentor | `vikram.shah@mentorlink.local` |
| Mentor | `neha.verma@mentorlink.local` |
| Mentor | `sanjay.rao@mentorlink.local` |
| Mentor | `priya.menon@mentorlink.local` |

These accounts are for local testing and demonstrations. Change or remove them before using the application with real users.

## Repository structure

```text
├── backend/            Flask API: app/ (api, models, services, utils), migrations/, tests/
├── frontend/           React + Vite + TypeScript + Tailwind: src/ (api, components, pages, context)
├── docs/               Milestone deliverables, class diagram, API plan
├── Dockerfile          Container build for deployment
└── README.md
```

## Branching

- **`main`** is the integrated branch for backend and frontend.
- **`frontend`** / **`vishal/backend`** may still be used for focused work; CI runs via `backend-ci.yml` and `frontend-ci.yml`.
