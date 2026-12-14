# MentorLink

Course project for Software Engineering, September 2026. IIT Madras Online BS.

Team name is Tech Titans. Team code is SE-SEP2026-Team-002. This repository holds both the frontend (`frontend/`) and the backend API (`backend/`).

MentorLink is for BS Data Science students who want a mentor, and for alumni who take them on. A student writes what they need help with and sends a request to a mentor. When the mentor accepts, the mentorship becomes active straight away; an admin can later sign off on it or revoke it. A student can have only one active mentor at a time. Chat between a student and a mentor stays private, and admins cannot read it.

## Team

| Name | Roll number | What they do |
| --- | --- | --- |
| Karthikeyan K | 21f3000837 | Product manager |
| Vishal Paraji Autade | 23f2005206 | Backend |
| Samriddhi Kashyap | 23f1001623 | Frontend |
| Aman Sagar | 23f3001369 | Scrum master, testing |
| Vivek | 22f3002306 | Full stack, testing |

## Run it

The backend has to be running; the frontend has no mock data.

**Backend** (port 8000). Full setup, including PostgreSQL, is in [`backend/README.md`](backend/README.md). Without PostgreSQL it falls back to a local SQLite file.

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows; use `source venv/bin/activate` elsewhere
pip install -r requirements-dev.txt
copy .env.example .env         # `cp` elsewhere
python seed_demo.py            # optional: demo student, mentor and admin accounts
python run.py
```

**Frontend** (port 5173), in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api` and the chat WebSocket to the backend. After `seed_demo.py`, the Student, Mentor and Admin buttons on the login page sign in with the demo accounts.

`npm run build` makes the production build (`npm run lint` and `npm run test` run ESLint and Vitest). Backend tests: `cd backend && python -m pytest`. API docs are served at http://localhost:8000/api/docs.

## Branching & Single Source of Truth

- **`vishal/backend`** is the single source of truth for everything under `backend/` (API endpoints, models, Alembic migrations, `openapi.yaml`, and backend tests). Do not edit `backend/` directly on `frontend` or `main`.
- **`frontend`** is used for UI/client work under `frontend/` and syncs `backend/` strictly from `vishal/backend`.
- **`main`** is the integrated branch containing verified `vishal/backend` + `frontend` code, enforced by `.github/workflows/backend-source-guard.yml`, `backend-ci.yml`, and `frontend-ci.yml`.

## What is on the screens

- **Students:** dashboard, profile and CV upload, mentor discovery with suggested mentors, requests, the active mentorship (sessions, progress, reallotment request), and real-time messages with attachments.
- **Mentors:** dashboard, profile and availability, incoming requests, mentees, sessions and progress reports, and messages.
- **Admins:** dashboard and activity heatmap, connections, match approvals, requests, mentors (add, verify, edit, suspend), users, reports and CSV export.

Mentor suggestions combine rule-based overlap (skills, goals, time slots) with text similarity from the `all-MiniLM-L6-v2` embedding model, computed on the backend.

The UI has a light theme and a dark theme.

## Repository structure

```text
├── backend/            Flask API: app/ (api, models, services, utils), migrations/, tests/
├── frontend/           React + Vite + TypeScript + Tailwind: src/ (api, components, pages, context)
├── docs/               Milestone deliverables, class diagram, API plan
└── README.md
```
