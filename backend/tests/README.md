# MentorLink Backend Test Suite

This directory contains the automated `pytest` suite for the MentorLink Flask backend (`39` tests total across `6` test modules: `30` passing core regression tests + `9` failing Sprint 2 defect verification cases).

---

## 1. How to Read the Test Files

| File | Tests | What It Covers |
| :--- | :---: | :--- |
| `conftest.py` | — | Shared pytest fixtures (`app`, `client`) using `TestingConfig` (isolated in-memory SQLite database). |
| `test_health.py` | 3 | Liveness (`/api/health`), database readiness (`/api/health/db`), and structured `404` JSON error handling. |
| `test_docs.py` | 4 | OpenAPI YAML (`/api/openapi.yaml`), OpenAPI JSON (`/api/openapi.json`), Swagger UI (`/api/docs`), and `/api/v1` alias routing. |
| `test_rbac.py` | 4 | Unauthenticated `401` guards and student/mentor/admin `403`/`200` RBAC isolation. |
| `test_api_flows.py` | 11 | End-to-end API flows: auth lifecycle, onboarding/completeness, mentorship requests, accept/reject/close, decline-reason validation, sessions & mutual attendance, session logs, private messaging & read receipts, admin privacy firewall, reallotment, and external/verified mentors. |
| `test_action_plan_phases.py` | 8 | Regression tests for Milestone 3 phases: direct activation, suggested mentors ranking, CV/chat file uploads, progress reports, skill radar, negative validation/error-handling cases, out-of-range heatmap year validation (`DEF-004`), and 2-slot mentor inbox freeze (`DEF-009`). |
| `test_failing_defects_demo.py` | 9 | Intentionally failing Sprint 2 defect verification cases (`DEF-005`–`DEF-008`, `DEF-010`–`DEF-014`) exposing open validation, state, policy, and security bugs (`30 passed, 9 failed` full run). |

### Reading Conventions
* Each test function starts with `test_` and is named after the workflow or invariant it verifies.
* Helper functions at the top of `test_api_flows.py` and `test_action_plan_phases.py` (`register`, `bearer`, `setup_student_and_mentor`, `create_relationship`) set up realistic user roles and JWT headers.
* Sections inside `test_api_flows.py` include `# API-XXX` comments mapping assertions directly to the team's planned API IDs and `openapi.yaml` operations.
* See [`API_TEST_MATRIX.md`](./API_TEST_MATRIX.md) for the complete endpoint-by-endpoint matrix with exact inputs, expected outputs, actual outputs, and pass/fail status.

---

## 2. How to Execute the Tests

### Run the Full Suite Including Failing Defect Cases (`30 passed, 9 failed`)
From the `backend/` directory:
```bash
python -m pytest -v --tb=short
```
Or from the repository root:
```bash
python -m pytest -c backend/pytest.ini backend/tests -v --tb=short
```

### Run Only the Passing Core Suite (`30 passed`, exit code `0`)
```bash
python -m pytest tests/ --ignore=tests/test_failing_defects_demo.py -v
```

### Run a Specific Test File
```bash
python -m pytest tests/test_health.py -v
python -m pytest tests/test_docs.py -v
python -m pytest tests/test_rbac.py -v
python -m pytest tests/test_api_flows.py -v
python -m pytest tests/test_action_plan_phases.py -v
python -m pytest tests/test_failing_defects_demo.py -v
```

### Run a Single Test by Name (`-k`)
```bash
python -m pytest -k "test_sessions_progress_and_message_history" -v
```

---

## 3. Test Isolation & Database Safety
* Tests run against `TestingConfig` (`sqlite:///:memory:`), creating a fresh schema before each test and tearing it down afterward.
* Running `pytest` **does not** modify or wipe your local PostgreSQL (`mentorlink_db`) development data.
