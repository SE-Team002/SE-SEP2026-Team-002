# API Handoff: Sessions, Messaging and Reallotment

**Assigned scope:** API-029 to API-039  
**Branch:** `vishal/backend`

These endpoints are open for teammate implementation. The models, serializers, migrations and database relationships already exist; the route modules, contract paths and tests need to be implemented.

## Files to implement

| File | APIs |
|---|---|
| `backend/app/api/sessions.py` | API-029, API-030, API-031, API-032, API-033 |
| `backend/app/api/messages.py` | API-034, API-035 |
| `backend/app/api/reallotment.py` | API-036, API-037, API-038, API-039 |
| `backend/app/api/__init__.py` | Register the three route modules |
| `backend/openapi.yaml` | Add the path definitions |
| `backend/tests/test_api_flows.py` | Add the endpoint tests |

## Endpoint scope

| ID | Method | Endpoint | Acceptance criteria |
|---|---|---|---|
| API-029 | POST | `/api/v1/mentorships/{id}/sessions` | Pair members only; future time and topic validated; no ratings field exists |
| API-030 | GET | `/api/v1/mentorships/{id}/sessions` | Pair members only; ordered by time; pagination supported |
| API-031 | POST | `/api/v1/sessions/{id}/attendance` | Each party confirms once; verification complete only when both confirm; no evaluative score stored |
| API-032 | POST | `/api/v1/mentorships/{id}/progress` | Pair members only; history timestamped; content length validated |
| API-033 | GET | `/api/v1/dashboard/me/session-metrics` | Metrics match source records; zero-session state handled; next session correct |
| API-034 | GET | `/api/v1/mentorships/{id}/messages` | Only mentor and student in pair can read; admin/IIC denied; pagination stable |
| API-035 | POST | `/api/v1/mentorships/{id}/messages` | Pair members only; empty/oversized input rejected; sender and timestamp recorded |
| API-036 | POST | `/api/v1/mentorships/{id}/reallotment-requests` | Student only; reason required; one open request per mentorship; timestamp retained |
| API-037 | GET | `/api/v1/admin/reallotment-requests` | Admin sees request reason and status; no private messages exposed; filters work |
| API-038 | POST | `/api/v1/admin/reallotment-requests/{id}/approve` | Admin only; transaction preserves 1:1 invariant; old connection closed; new assignment created |
| API-039 | POST | `/api/v1/admin/reallotment-requests/{id}/decline` | Decision note captured; existing mentorship remains active; duplicate decision blocked |

## Existing support

- Models: `app/models/session.py`, `app/models/progress.py`, `app/models/message.py`, `app/models/relationship.py`
- Serializers: `session_brief`, `progress_brief`, `message_brief` in `app/services/mentorship.py`
- Shared helpers: `roles_required`, `current_user`, `json_body`, `parse_datetime`, `pagination_meta`
- Standard response envelope: `success()` and `error()` in `app/utils/responses.py`
- Audit helper: `record_audit()` in `app/utils/audit.py`
