# MentorLink Testing & Verification Guide

This guide documents how to run backend, frontend, OpenAPI, and local smoke checks for **MentorLink** (`SE-SEP2026-Team-002`).

## 1. Backend Tests (`pytest`)

Activate the backend virtual environment first:

```bash
cd backend
python -m pytest tests/ -v
```

Run a focused test file while developing:

```bash
python -m pytest tests/test_notifications.py -v
python -m pytest tests/test_validation_utils.py -v
python -m pytest tests/test_docs.py -v
```

Validate the OpenAPI 3.0 specification directly:

```bash
python -c "import yaml; spec = yaml.safe_load(open('openapi.yaml', encoding='utf-8')); print(spec['openapi'], spec['info']['title'])"
```

## 2. Frontend Tests, Lint & Build (`Vitest`, `ESLint`, `Vite`)

```bash
cd frontend
npm run lint
npm run test
npm run build
```

Run targeted Vitest files:

```bash
npx vitest run src/utils/url.test.ts src/utils/format.test.ts src/utils/mentorAvailability.test.ts
```

## 3. Live Local Smoke Checks

With the backend running on `http://127.0.0.1:8000` and frontend on `http://localhost:5173`:

- **Liveness:** `GET http://127.0.0.1:8000/api/health`
- **Database readiness:** `GET http://127.0.0.1:8000/api/health/db`
- **Swagger UI:** `GET http://127.0.0.1:8000/api/docs`
- **Vite API proxy:** `GET http://localhost:5173/api/health`

## 4. CI Workflows

- `.github/workflows/backend-ci.yml`: Validates `backend/openapi.yaml` and runs `pytest tests/ -v` on Python 3.12.
- `.github/workflows/frontend-ci.yml`: Runs ESLint, Vitest, and the TypeScript/Vite production build.
