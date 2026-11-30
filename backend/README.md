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
pip install -r requirements.txt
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

### 4. Apply Migrations and Run the Development Server

```bash
python -m flask --app run.py db upgrade
python run.py
```
`run.py` also applies pending migrations automatically when using the local SQLite fallback.
The server will start on **http://127.0.0.1:8000** (matching the Vite frontend `/api` proxy).

### 5. Optional: Seed Demo Data

```bash
python seed_demo.py
```

Demo password: `DemoPass123`

| Role | Email |
|---|---|
| Admin | `admin@mentorlink.local` |
| Student | `student@mentorlink.local` |
| Student | `student2@mentorlink.local` |
| Mentor | `mentor@mentorlink.local` |
| Mentor | `mentor2@mentorlink.local` |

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
| `/api/v1/admin/mentorship-requests` | GET | Admin approval queue with status counts |
| `/api/v1/admin/mentorship-requests/{id}/decision` | POST | Admin approves or rejects a mentor-accepted match |

The workflow is `pending_mentor` → `pending_admin` → `approved` or `rejected`. Admin approval activates the relationship and increments the mentor's active mentee count.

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

