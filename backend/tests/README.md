# MentorLink Backend Test Suite

This directory contains the automated `pytest` suite for the MentorLink Flask backend (`24` tests total across `4` test modules).

---

## 1. How to Read the Test Files

| File | Tests | What It Covers |
| :--- | :---: | :--- |
| `conftest.py` | — | Shared pytest fixtures (`app`, `client`) using `TestingConfig` (isolated in-memory SQLite database). |
| `test_health.py` | 3 | Liveness (`/api/health`), database readiness (`/api/health/db`), and structured `404` JSON error handling. |
| `test_docs.py` | 4 | OpenAPI YAML (`/api/openapi.yaml`), OpenAPI JSON (`/api/openapi.json`), Swagger UI (`/api/docs`), and `/api/v1` alias routing. |
| `test_api_flows.py` | 11 | End-to-end API flows: auth lifecycle, onboarding/completeness, mentorship requests, accept/reject/close, sessions & mutual attendance, session logs, private messaging & read receipts, admin privacy firewall, reallotment, and external/verified mentors. |
| `test_action_plan_phases.py` | 6 | Regression tests for Milestone 3 phases: direct activation, suggested mentors ranking, CV/chat file uploads, progress reports, skill radar, and negative validation/error-handling cases. |

### Reading Conventions
* Each test function starts with `test_` and is named after the workflow or invariant it verifies.
* Helper functions at the top of `test_api_flows.py` and `test_action_plan_phases.py` (`register`, `bearer`, `setup_student_and_mentor`, `create_relationship`) set up realistic user roles and JWT headers.
* Sections inside `test_api_flows.py` include `# API-XXX` comments mapping assertions directly to the team's planned API IDs and `openapi.yaml` operations.

---

## 2. How to Execute the Tests

### Run the Full Test Suite (24 tests)
From the `backend/` directory:
```bash
python -m pytest -v
```
Or from the repository root:
```bash
python -m pytest -c backend/pytest.ini backend/tests -v
```

### Run a Specific Test File
```bash
python -m pytest tests/test_health.py -v
python -m pytest tests/test_docs.py -v
python -m pytest tests/test_api_flows.py -v
python -m pytest tests/test_action_plan_phases.py -v
```

### Run a Single Test by Name (`-k`)
```bash
python -m pytest -k "test_sessions_progress_and_message_history" -v
```

---

## 3. Test Isolation & Database Safety
* Tests run against `TestingConfig` (`sqlite:///:memory:`), creating a fresh schema before each test and tearing it down afterward.
* Running `pytest` **does not** modify or wipe your local PostgreSQL (`mentorlink_db`) development data.
