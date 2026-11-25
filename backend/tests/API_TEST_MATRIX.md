# MentorLink Backend — Complete API Test-Case Matrix

**Suite Status:** `39` pytest functions total (`30 passed, 9 failed` — `30` passing core regression tests + `9` failing Sprint 2 defect verification cases in `test_failing_defects_demo.py`)  
**Test Environment:** Isolated `TestingConfig` (`sqlite:///:memory:`) via Flask test client  
**Command:** `python -m pytest -c backend/pytest.ini backend/tests -v --tb=short` (or `--ignore=backend/tests/test_failing_defects_demo.py` for the `30 passed` baseline)  
**Note:** Every canonical route is served under `/api/v1/...` (with `/api/...` backward-compatible alias).

---

## 1. Health, Error Framework & OpenAPI Documentation

| Test ID | API ID | Method & Endpoint | Case Type | Input / Precondition | Expected Output | Actual Output | Pytest Function | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-001** | `API-001` | `GET /api/v1/health` | Positive | Unauthenticated `GET` | `200 OK`, `status: "healthy"` | `200 OK`, `status: "healthy"` returned | `test_liveness_health_check` | PASS |
| **TC-002** | `API-002` | `GET /api/v1/health/db` | Positive | Active DB connection | `200 OK`, `status: "ready"`, `database: "connected"` | `200 OK`, `status: "ready"`, `database: "connected"` | `test_database_readiness_check` | PASS |
| **TC-003** | `API-001` | `GET /api/v1/health/live` | Positive | Liveness probe | `200 OK` | *Not executed in pytest* | *Not directly called in pytest* | UNTESTED |
| **TC-004** | `API-002` | `GET /api/v1/health/ready` | Positive | Readiness probe | `200 OK` | *Not executed in pytest* | *Not directly called in pytest* | UNTESTED |
| **TC-005** | `API-003` | `GET /api/non-existent-endpoint` | Negative | Unknown route | `404 Not Found`, JSON error | `404 Not Found`, JSON `error` returned | `test_404_not_found_handling` | PASS |
| **TC-006** | `API-027` | `GET /api/openapi.yaml` | Positive | `GET` request | `200 OK`, OpenAPI `3.0.3` YAML | `200 OK`, valid `3.0.3` YAML served | `test_openapi_yaml_is_served` | PASS |
| **TC-007** | `API-027` | `GET /api/openapi.json` | Positive | `GET` request | `200 OK`, OpenAPI `3.0.3` JSON | `200 OK`, valid `3.0.3` JSON served | `test_openapi_json_is_served` | PASS |
| **TC-008** | `API-027` | `GET /api/v1/openapi.json` | Positive | `GET` under `/api/v1` | `200 OK`, OpenAPI `3.0.3` JSON | `200 OK`, `3.0.3` JSON served | `test_docs_are_available_under_v1_alias` | PASS |
| **TC-009** | `API-027` | `GET /api/docs` | Positive | `GET` request | `200 OK`, Swagger UI HTML | `200 OK`, Swagger UI HTML rendered | `test_swagger_ui_is_served` | PASS |

---

## 2. Identity, Auth & RBAC

| Test ID | API ID | Method & Endpoint | Case Type | Input / Precondition | Expected Output | Actual Output | Pytest Function | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-010** | `API-004` | `POST /api/v1/auth/register` | Positive | Valid email, password, `display_name`, `role` | `201 Created`, user registered | `201 Created`, user record persisted | `test_auth_lifecycle_and_pending_mentor_login` | PASS |
| **TC-011** | `API-005` | `POST /api/v1/auth/login` | Positive | Active student credentials | `200 OK`, `access_token` + `refresh_token` | `200 OK`, JWT tokens returned | `test_auth_lifecycle_and_pending_mentor_login` | PASS |
| **TC-012** | `API-005` | `POST /api/v1/auth/login` | Negative | Pending mentor before admin approval | `403 Forbidden` | `403 Forbidden`, login blocked | `test_auth_lifecycle_and_pending_mentor_login` | PASS |
| **TC-013** | `API-006` | `POST /api/v1/auth/refresh` | Positive | Valid `refresh_token` | `200 OK`, new `access_token` | `200 OK`, new `access_token` issued | `test_auth_lifecycle_and_pending_mentor_login` | PASS |
| **TC-014** | `API-007` | `GET /api/v1/auth/me` | Positive / Negative | Valid JWT -> `200`; revoked JWT -> `401` | `200 OK` / `401 Unauthorized` | `200 OK` before logout; `401` after | `test_auth_lifecycle_and_pending_mentor_login` | PASS |
| **TC-015** | `API-008` | `POST /api/v1/auth/logout` | Integration | Logout revokes JTI in blocklist | `200 OK`, token invalidated | `200 OK`, JTI added to blocklist | `test_auth_lifecycle_and_pending_mentor_login` | PASS |
| **TC-016** | `API-009` | `GET /api/v1/auth/validate` | Positive | Valid JWT token check | `200 OK` | *Not executed in pytest* | *Not directly called in pytest* | UNTESTED |
| **TC-017** | `API-009` | `GET /api/v1/auth/validate/mentor` | Security | Mentor role check | `200` (mentor) / `403` (others) | *Not executed in pytest* | *Not directly called in pytest* | UNTESTED |
| **TC-018** | `API-009` | `GET /api/v1/auth/validate/student` | Security | Student role check | `200` (student) / `403` (others) | *Not executed in pytest* | *Not directly called in pytest* | UNTESTED |

---

## 3. Profiles, Reference Data, Uploads & Skill Radar

| Test ID | API ID | Method & Endpoint | Case Type | Input / Precondition | Expected Output | Actual Output | Pytest Function | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-019** | `API-010` | `PUT /api/v1/students/me/profile` | Positive | Student JWT + cohort, level, skills, goals | `201`/`200`, profile saved | `201`/`200`, profile saved | `test_profiles_completeness_and_reference_data` | PASS |
| **TC-020** | `API-011` | `GET /api/v1/students/me/profile` | Positive | Student JWT | `200 OK`, student profile + completeness | `200 OK`, profile & completeness returned | `test_profiles_completeness_and_reference_data` | PASS |
| **TC-021** | `API-012` | `PUT /api/v1/mentors/me/profile` | Positive | Mentor JWT + role, company, skills, `max_mentees` | `201`/`200`, profile saved | `201`/`200`, mentor profile saved | `test_profiles_completeness_and_reference_data` | PASS |
| **TC-022** | `API-013` | `GET /api/v1/mentors/me/profile` | Positive | Mentor JWT | `200 OK`, mentor profile + capacity | `200 OK`, profile & capacity returned | `test_profiles_completeness_and_reference_data` | PASS |
| **TC-023** | `API-014` | `GET /api/v1/reference/skills` | Positive | Authenticated `GET` | `200 OK`, skills list | `200 OK`, skills list returned | `test_profiles_completeness_and_reference_data` | PASS |
| **TC-024** | `API-015` | `GET /api/v1/reference/interests` | Positive | Authenticated `GET` | `200 OK`, interests list | `200 OK`, interests list returned | `test_profiles_completeness_and_reference_data` | PASS |
| **TC-025** | `API-015` | `GET /api/v1/reference/domains` | Positive | Authenticated `GET` | `200 OK`, domains list | `200 OK`, domains list returned | `test_profiles_completeness_and_reference_data` | PASS |
| **TC-026** | `API-015` | `GET /api/v1/reference/guidance-areas` | Positive | Authenticated `GET` | `200 OK`, guidance areas list | `200 OK`, guidance areas returned | `test_profiles_completeness_and_reference_data` | PASS |
| **TC-027** | `API-016` | `GET /api/v1/profiles/me/completeness` | Positive | Student / Mentor JWT | `200 OK`, completeness % + missing fields | `200 OK`, completeness verified | `test_profiles_completeness_and_reference_data` | PASS |
| **TC-028** | Extended | `POST /api/v1/students/me/resume` | Positive / Negative | Multipart PDF/DOCX upload; invalid ext rejected | `200`/`201` on valid, `400` on invalid | Valid upload succeeded; invalid rejected `400` | `test_phase3_resume_and_chat_file_uploads_with_access_control`, `test_negative_validation_and_error_handling_cases` | PASS |
| **TC-029** | Extended | `GET /api/v1/uploads/{scope}/{owner_id}/{filename}` | Security | Owner / pair member vs unauthorized user | `200` for authorized, `403` for unauthorized | `200` for authorized; `403` for outsider | `test_phase3_resume_and_chat_file_uploads_with_access_control` | PASS |
| **TC-030** | Extended | `GET /api/v1/dashboard/me/skill-bridge` | Positive | Student with profile + progress | `200 OK`, radar rings & next topic | `200 OK`, radar rings & next topic matched | `test_skill_bridge_radar_rings_progression_and_next_topic` | PASS |

---

## 4. Discovery, Mentorship Requests & Lifecycle

| Test ID | API ID | Method & Endpoint | Case Type | Input / Precondition | Expected Output | Actual Output | Pytest Function | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-031** | `API-050` | `GET /api/v1/mentors` | Positive | Student JWT + optional search/skill/available filters | `200 OK`, verified mentors ranked by overlap | `200 OK`, verified mentors ranked | `test_student_request_mentor_accept_and_admin_approve` | PASS |
| **TC-032** | `API-049` | `GET /api/v1/students/me/suggested-mentors` | Positive | Student with skills/goals | `200 OK`, ranked suggested mentors | `200 OK`, mentors ranked by skills/slots/goals | `test_phase2_suggested_mentors_ranking_with_skills_slots_and_goals` | PASS |
| **TC-033** | `API-051` | `POST /api/v1/students/me/mentorship-requests` | Positive / Negative | Valid `mentor_id` + problem/goal/outcome; duplicate/active blocked | `201 Created` / `400`/`409` | `201 Created` on valid; `400`/`409` on invalid/duplicate | `test_student_request_mentor_accept_and_admin_approve`, `test_negative_validation_and_error_handling_cases` | PASS |
| **TC-034** | `API-052` | `GET /api/v1/students/me/mentorship-requests` | Positive | Student JWT | `200 OK`, student's sent requests | `200 OK`, sent requests returned | `test_student_request_mentor_accept_and_admin_approve` | PASS |
| **TC-035** | `API-053` | `GET /api/v1/mentors/me/mentorship-requests` | Positive | Mentor JWT | `200 OK`, incoming requests | `200 OK`, incoming requests returned | `test_student_request_mentor_accept_and_admin_approve` | PASS |
| **TC-036** | `API-054` | `POST /api/v1/mentorship-requests/{id}/mentor-decision` | Integration | `decision: "accept"` or `"decline"` | `200 OK`, pairing updated / activated | `200 OK`, pairing activated or declined | `test_student_request_mentor_accept_and_admin_approve`, `test_mentor_decline_and_admin_reject_paths`, `test_phase1_direct_activation_cancels_stale_and_increments_capacity` | PASS |
| **TC-037** | `API-021` | `GET /api/v1/students/me/mentorship` | Positive | Student JWT | `200 OK`, active mentorship & mentor summary | `200 OK`, active mentorship returned | `test_mentorship_accept_and_close` | PASS |
| **TC-038** | `API-022` | `GET /api/v1/mentors/me/allotments` | Positive | Mentor JWT | `200 OK`, pending & active pairings | `200 OK`, pairings list returned | `test_mentorship_accept_and_close` | PASS |
| **TC-039** | `API-023` | `POST /api/v1/mentorships/{id}/accept` | Positive | Mentor accepts pending pairing | `200 OK`, status `active`, capacity updated | `200 OK`, status set `active` | `test_mentorship_accept_and_close` | PASS |
| **TC-040** | `API-024` | `POST /api/v1/mentorships/{id}/reject` | Negative / Positive | Missing reason -> `400`; valid reason -> `200` | `400` / `200 OK` | `400` without reason; `200` with reason | `test_mentorship_reject_requires_reason` | PASS |
| **TC-041** | `API-025` | `GET /api/v1/mentors/me/mentees` | Positive | Mentor JWT | `200 OK`, active mentees roster | `200 OK`, active mentees returned | `test_mentorship_accept_and_close` | PASS |
| **TC-042** | `API-026` | `POST /api/v1/mentorships/{id}/close` | Positive | Authorized close with reason | `200 OK`, status `completed` | `200 OK`, relationship closed as `completed` | `test_mentorship_accept_and_close` | PASS |

---

## 5. Sessions, Attendance, Progress & Session Logs

| Test ID | API ID | Method & Endpoint | Case Type | Input / Precondition | Expected Output | Actual Output | Pytest Function | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-043** | `API-029` | `POST /api/v1/mentorships/{id}/sessions` | Positive / Negative | Future time -> `201`; past time -> `400` | `201 Created` / `400 Bad Request` | `201 Created` (future); `400` (past) | `test_sessions_progress_and_message_history` | PASS |
| **TC-044** | `API-030` | `GET /api/v1/mentorships/{id}/sessions` | Positive | Pair member JWT | `200 OK`, ordered paginated sessions | `200 OK`, 1 session returned | `test_sessions_progress_and_message_history` | PASS |
| **TC-045** | `API-031` | `POST /api/v1/sessions/{id}/attendance` | Integration | Student confirms -> Mentor confirms | `200 OK`, `completed` only when both confirm | `200 OK`, status transitioned to `completed` | `test_sessions_progress_and_message_history` | PASS |
| **TC-046** | `API-032` | `POST /api/v1/mentorships/{id}/progress` | Positive / Negative | Valid `progress_percent: 40` -> `201`; `101` -> `400` | `201 Created` / `400 Bad Request` | `201 Created` on 40; `400` on 101 | `test_sessions_progress_and_message_history` | PASS |
| **TC-047** | `API-032` | `GET /api/v1/mentorships/{id}/progress` | Positive | Pair member JWT | `200 OK`, progress history | `200 OK`, progress records returned | `test_sessions_progress_and_message_history` | PASS |
| **TC-048** | `API-033` | `GET /api/v1/dashboard/me/session-metrics` | Positive | Participant JWT | `200 OK`, conducted count & attendance rate | `200 OK`, `conducted_sessions: 1`, `attendance_rate: 100.0` | `test_sessions_progress_and_message_history` | PASS |
| **TC-049** | `API-060` | `POST /api/v1/sessions/{id}/log` | Positive / Negative | Valid notes/action items -> `200`; `rating: 5` -> `400` | `200 OK` / `400 Bad Request` | `200 OK` on log; `400` when rating passed | `test_subendpoints_session_log_read_receipts_and_admin_mentors` | PASS |
| **TC-050** | `API-061` | `GET /api/v1/sessions/{id}/log` | Positive | Pair member JWT | `200 OK`, session log details | `200 OK`, saved topic & notes returned | `test_subendpoints_session_log_read_receipts_and_admin_mentors` | PASS |
| **TC-051** | `API-062` | `POST /api/v1/mentorships/{id}/progress-reports` | Positive | Pair member submits structured report | `201 Created` | `201 Created`, report saved | `test_phase4_progress_reports_and_admin_visibility` | PASS |
| **TC-052** | `API-062` | `GET /api/v1/mentorships/{id}/progress-reports` | Positive | Pair member JWT | `200 OK`, progress reports list | `200 OK`, reports list returned | `test_phase4_progress_reports_and_admin_visibility` | PASS |

---

## 6. Private Messaging & Attachments

| Test ID | API ID | Method & Endpoint | Case Type | Input / Precondition | Expected Output | Actual Output | Pytest Function | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-053** | `API-034` | `GET /api/v1/mentorships/{id}/messages` | Positive / Security | Pair member -> `200`; Admin JWT -> `403` | `200 OK` / `403 Forbidden` | `200 OK` for pair; `403` for admin | `test_sessions_progress_and_message_history` | PASS |
| **TC-054** | `API-035` | `POST /api/v1/mentorships/{id}/messages` | Positive / Negative | Valid body -> `201`; empty/oversized -> `400` | `201 Created` / `400 Bad Request` | `201 Created` on valid; `400` on invalid | `test_sessions_progress_and_message_history`, `test_negative_validation_and_error_handling_cases` | PASS |
| **TC-055** | `API-063` | `POST /api/v1/mentorships/{id}/messages/read` | Positive | Recipient marks unread messages read | `200 OK`, `marked_read_count >= 1` | `200 OK`, `marked_read_count >= 1` | `test_subendpoints_session_log_read_receipts_and_admin_mentors` | PASS |
| **TC-056** | Extended | `POST /api/v1/mentorships/{id}/attachments` | Positive / Security | Pair member uploads attachment; non-member `403` | `201 Created` / `403 Forbidden` | `201 Created` for pair; `403` for outsider | `test_phase3_resume_and_chat_file_uploads_with_access_control` | PASS |

---

## 7. Reallotment & Administration

| Test ID | API ID | Method & Endpoint | Case Type | Input / Precondition | Expected Output | Actual Output | Pytest Function | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-057** | `API-036` | `POST /api/v1/mentorships/{id}/reallotment-requests` | Positive / Negative | Valid reason -> `201`; unknown category -> `400`; duplicate -> `409` | `201` / `400` / `409` | `201` valid; `400` unknown; `409` duplicate | `test_reallotment_approval_creates_fresh_allotment` | PASS |
| **TC-058** | `API-037` | `GET /api/v1/admin/reallotment-requests` | Positive | Admin JWT + `status` filter | `200 OK`, queue without chat content | `200 OK`, filtered queue returned | `test_reallotment_approval_creates_fresh_allotment`, `test_admin_approval_onboarding_and_reporting` | PASS |
| **TC-059** | `API-038` | `POST /api/v1/admin/reallotment-requests/{id}/approve` | Integration | Admin approves when free mentor exists | `200 OK`, old closed, new `pending` allotment created | `200 OK`, old `completed`, new `pending`, audited | `test_reallotment_approval_creates_fresh_allotment` | PASS |
| **TC-060** | `API-039` | `POST /api/v1/admin/reallotment-requests/{id}/decline` | Negative / Positive | Missing note -> `400`; valid `admin_notes` -> `200`, pair stays `active` | `400` / `200 OK` | `400` missing note; `200` declined, pair `active` | `test_reallotment_decline_preserves_existing_mentorship` | PASS |
| **TC-061** | `API-040` | `GET /api/v1/admin/dashboard/statistics` | Positive | Admin JWT | `200 OK`, user/pair/session stats | `200 OK`, stats payload returned | `test_admin_approval_onboarding_and_reporting` | PASS |
| **TC-062** | `API-040` | `GET /api/v1/admin/dashboard/activity` | Positive | Admin JWT | `200 OK`, activity heatmap aggregates | `200 OK`, heatmap aggregates returned | `test_phase4_progress_reports_and_admin_visibility` | PASS |
| **TC-063** | `API-041` | `GET /api/v1/admin/participants` | Positive | Admin JWT + search filter | `200 OK`, paginated participants | `200 OK`, filtered participants returned | `test_admin_approval_onboarding_and_reporting` | PASS |
| **TC-064** | `API-042` | `GET /api/v1/admin/mentors` | Positive | Admin JWT | `200 OK`, mentors list | `200 OK`, mentors list returned | `test_admin_approval_onboarding_and_reporting` | PASS |
| **TC-065** | `API-042` | `POST /api/v1/admin/mentors` | Positive | Admin JWT + mentor payload | `201 Created`, mentor onboarded | `201 Created`, mentor record created | `test_admin_approval_onboarding_and_reporting` | PASS |
| **TC-066** | `API-042` | `PATCH /api/v1/admin/mentors` | Positive | Admin JWT + `user_id` in body | `200 OK`, mentor updated | *Covered via `{id}` path variant* | *Covered via `TC-067`* | PASS |
| **TC-067** | `API-042` | `PATCH /api/v1/admin/mentors/{id}` | Positive | Admin JWT + `account_status` / profile fields | `200 OK`, mentor updated | `200 OK`, mentor activated/updated | `test_auth_lifecycle_and_pending_mentor_login`, `test_admin_approval_onboarding_and_reporting` | PASS |
| **TC-068** | `API-068` | `POST /api/v1/admin/mentors/external` | Positive | Admin JWT + CSR sponsor fields | `201 Created`, `category: "iic_csr_sponsor"` | `201 Created`, external mentor onboarded | `test_subendpoints_session_log_read_receipts_and_admin_mentors` | PASS |
| **TC-069** | `API-069` | `POST /api/v1/admin/mentors/{id}/verify` | Positive | Admin JWT + `is_verified: true` | `200 OK`, `is_verified: true` | `200 OK`, `is_verified` set `true` | `test_subendpoints_session_log_read_receipts_and_admin_mentors` | PASS |
| **TC-070** | `API-043` | `GET /api/v1/admin/connections` | Positive | Admin JWT | `200 OK`, connection tracker | `200 OK`, connections list returned | `test_admin_approval_onboarding_and_reporting` | PASS |
| **TC-071** | `API-044` | `GET /api/v1/admin/reports/summary` | Positive | Admin JWT | `200 OK`, report breakdown | `200 OK`, summary returned | `test_admin_approval_onboarding_and_reporting` | PASS |
| **TC-072** | `API-045` | `GET /api/v1/admin/reports/export.csv` | Positive | Admin JWT | `200 OK`, `text/csv` stream | `200 OK`, `text/csv` streamed | `test_admin_approval_onboarding_and_reporting` | PASS |
| **TC-073** | `API-064` | `GET /api/v1/admin/mentorship-requests` | Positive | Admin JWT | `200 OK`, match request queue | `200 OK`, requests queue returned | `test_student_request_mentor_accept_and_admin_approve` | PASS |
| **TC-074** | `API-066` / `API-067` | `POST /api/v1/admin/mentorship-requests/{id}/decision` | Integration | `decision: "approve"` or `"reject"` | `200 OK`, relationship updated & audited | `200 OK`, approved/rejected & audited | `test_student_request_mentor_accept_and_admin_approve`, `test_mentor_decline_and_admin_reject_paths` | PASS |
| **TC-075** | Extended | `GET /api/v1/admin/progress-reports` | Positive | Admin JWT | `200 OK`, admin progress visibility | `200 OK`, progress reports returned | `test_phase4_progress_reports_and_admin_visibility` | PASS |
| **TC-076** | `API-009` / RBAC | Anonymous, Student, Mentor, Admin across protected routes | Security | No JWT -> `401`; cross-role calls -> `403`; admin -> `200` | `401` / `403` / `200` | Enforced `401`, `403`, and `200` across all tested routes | `test_unauthenticated_access_returns_401`, `test_student_cannot_access_mentor_or_admin_endpoints`, `test_mentor_cannot_access_admin_endpoints`, `test_admin_has_full_admin_access` | PASS |
| **TC-077** | `DEF-004` Fix | `GET /api/v1/admin/dashboard/activity?year=99999&term=sep` | Negative | Admin JWT + out-of-range calendar `year=99999` | `400 Bad Request` (`"year must be between 1970 and 2100."`) | `400 Bad Request`, `{"message": "year must be between 1970 and 2100.", "status": "error", "success": false}` | `test_activity_heatmap_out_of_range_year_validation` | PASS |
| **TC-078** | `DEF-009` Fix | `POST /api/v1/students/me/mentorship-requests` & `POST /api/v1/mentorship-requests/{id}/mentor-decision` | Integration / Policy | Mentor `max_mentees=2` (`0` active); 2 pending requests fill inbox -> 3rd student requests -> mentor declines without reason, then with `>= 5` char reason | 3rd request blocked `409` (`is_inbox_frozen: true`); empty decline reason `400`; decline with reason unfreezes slots so 3rd request succeeds (`201`) | `409 Conflict` (`is_inbox_frozen: true`), `400` on missing reason, `200` on decline with reason, then `201 Created` | `test_inbox_freezes_when_pending_requests_fill_empty_slots_and_unfreezes_on_decline_with_reason` | PASS |

---

## 8. Sprint 2 Defect Backlog — Failing Test Cases (`9 FAILED` in `test_failing_defects_demo.py`)

| Test ID | Defect ID | Method & Endpoint | Case Type | Exact Input / Precondition | Expected Output | Verbatim Actual Output (Observed) | Pytest Function | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-079** | `DEF-005` | `POST /api/v1/sessions/{id}/attendance` | State Conflict | Cancel scheduled session (`status="cancelled"`); student sends `{"confirmed": true}` | `409 Conflict` JSON error rejecting attendance on cancelled session | `200 OK`: `{"data": {"session": {"status": "cancelled", "student_confirmed": true, ...}}, "message": "Attendance confirmed.", "status": "success", "success": true}` | `test_attendance_on_cancelled_session_should_conflict` | **FAIL** |
| **TC-080** | `DEF-006` | `POST /api/v1/sessions/{id}/log` | Negative Validation | Scheduled session; student sends empty JSON body `{}` | `400 Bad Request` JSON error requiring log notes or action items | `200 OK`: `{"data": {"duration_minutes": 45, "notes": null, "status": "scheduled", ...}, "message": "Session log recorded successfully.", "status": "success", "success": true}` | `test_session_log_empty_json_should_return_400` | **FAIL** |
| **TC-081** | `DEF-007` | `POST /api/v1/mentorships/{id}/progress` | Policy Guard | Active mentorship; mentor sends `{"goal_title": "SQL Milestone", "rating": 5}` | `400 Bad Request` blocking numeric `rating` under non-judgmental policy | `201 Created`: `{"data": {"progress": {"goal_title": "SQL Milestone", "progress_percent": 0, ...}}, "message": "Progress update recorded.", "status": "success", "success": true}` | `test_progress_update_should_block_numerical_ratings` | **FAIL** |
| **TC-082** | `DEF-008` | `POST /api/v1/sessions/{id}/attendance` | Date Validation | Scheduled session; student sends `{"confirmed": true, "conducted_at": "2099-01-01T10:00:00+00:00"}` | `400 Bad Request` rejecting future `conducted_at` completion date | `200 OK`: `{"data": {"session": {"scheduled_at": "2099-01-01T10:00:00+00:00", "student_confirmed": true, ...}}, "message": "Attendance confirmed.", "status": "success", "success": true}` | `test_attendance_future_conducted_at_should_return_400` | **FAIL** |
| **TC-083** | `DEF-010` | `GET /api/v1/students/me/suggested-mentors?limit=not-an-int` | Query Validation | Student JWT + non-integer query param `limit=not-an-int` | `400 Bad Request` reporting invalid integer `limit` parameter | `200 OK`: `{"data": {"mentors": [...], "pagination": {"per_page": 20, "total": 1, ...}}, "status": "success", "success": true}` | `test_suggested_mentors_invalid_limit_should_return_400` | **FAIL** |
| **TC-084** | `DEF-011` | `GET /api/v1/admin/reports/export.csv` | Security (CSV Injection) | Student registered with `display_name="=CMD\|' /C calc'!A0"`; admin exports CSV | `200 OK` with formula cell escaped/prefixed (e.g. `'=CMD\|...`) | `200 OK`, unescaped raw formula row returned: `18956d5a-...,=CMD\|' /C calc'!A0,csv_inj@test.local,student,active,no,...` | `test_csv_export_should_sanitize_formula_injection` | **FAIL** |
| **TC-085** | `DEF-012` | `POST /api/v1/auth/logout` | Error Handling | Authenticated student sends `{"refresh_token": "not-a-valid-jwt"}` | `400 Bad Request` structured error for malformed JWT | `500 Internal Server Error` (`DecodeError: Not enough segments`): `{"message": "Unable to logout", "status": "error"}` | `test_logout_malformed_refresh_token_should_return_400_not_500` | **FAIL** |
| **TC-086** | `DEF-013` | `POST /api/v1/admin/reallotment-requests/{id}/approve` | Capacity Policy | Only replacement mentor (`max_mentees=1`, `active=0`) has 1 pending request in inbox (frozen); admin sends `{"admin_notes": "Checking replacement availability."}` | `409 Conflict` refusing assignment while replacement mentor's inbox is frozen | `200 OK`: `{"data": {"new_mentor": {"active_mentee_count": 0, "max_mentees": 1, ...}, "new_relationship": {"status": "pending"}}, "message": "Reallotment approved...", "status": "success", "success": true}` | `test_reallotment_approve_should_respect_inbox_freeze` | **FAIL** |
| **TC-087** | `DEF-014` | `PUT /api/v1/mentors/me/profile` | Capacity Invariant | Mentor with `active_mentee_count=2`, `max_mentees=2` sends `{"max_mentees": 1}` | `400 Bad Request` disallowing `max_mentees < active_mentee_count` | `200 OK`: `{"action": "updated", "message": "Mentor profile updated successfully", "profile": {"active_mentee_count": 2, "max_mentees": 1, ...}, "status": "success"}` | `test_mentor_profile_cannot_lower_max_mentees_below_active_mentees` | **FAIL** |
