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

### 4. Run the Development Server

```bash
python run.py
```
The server will start on **http://127.0.0.1:8000** (matching the Vite frontend `/api` proxy).

---

## 🩺 Health Check Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | GET | System liveness, uptime, and environment check |
| `/api/health/db` | GET | Database connection ping (`SELECT 1`), latency, and pool status |

---

## 🗄️ Database Migrations (Flask-Migrate)

```bash
# Initialize migrations directory (already initialized)
flask db init

# Create a new migration after editing models
flask db migrate -m "Description of model changes"

# Apply migrations to database
flask db upgrade
```

---

## 🧪 Running Tests

```bash
pytest tests/ -v
```

