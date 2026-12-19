"""Reactivating a suspended mentor gives back the mentees that suspension released."""

import uuid

from app.extensions import db
from app.models.relationship import MentorshipRelationship
from app.models.user import User
from tests.test_api_flows import bearer, put_student_profile, register, setup_student_and_mentor, user_id
from tests.test_bug_fixes import _request_and_accept


def _set_status(client, admin_headers, mentor_id, status):
    response = client.patch(f"/api/v1/admin/mentors/{mentor_id}", headers=admin_headers,
                            json={"account_status": status})
    assert response.status_code == 200, response.get_json()


def _titles(client, headers):
    data = client.get("/api/v1/notifications", headers=headers).get_json()["data"]
    return [n["title"] for n in data["notifications"]]


def _rel(app, rel_id):
    with app.app_context():
        rel = db.session.get(MentorshipRelationship, uuid.UUID(rel_id))
        return str(rel.status), rel.end_reason


def test_reactivation_restores_mentee_and_notifies_once(client, app):
    admin, student, mentor = setup_student_and_mentor(client, app)
    mentor_id = user_id(app, "mentor@test.local")
    _, rel_id = _request_and_accept(client, student, mentor, mentor_id)

    _set_status(client, admin, mentor_id, "suspended")
    assert _rel(app, rel_id) == ("cancelled", "mentor_suspended")

    _set_status(client, admin, mentor_id, "active")
    assert _rel(app, rel_id) == ("active", None)
    mine = client.get("/api/v1/students/me/mentorship", headers=student).get_json()["data"]
    assert mine["mentorship"]["id"] == rel_id
    assert _titles(client, student).count("Your mentorship is active again") == 1

    with app.app_context():
        mentor_user = db.session.get(User, uuid.UUID(mentor_id))
        assert mentor_user.mentor_profile.active_mentee_count == 1
        student_user = User.query.filter_by(email="student@test.local").one()
        assert student_user.student_profile.has_active_mentor is True
        assert student_user.student_profile.seeking_mentor is False


def test_student_who_moved_on_is_not_pulled_back(client, app):
    admin, student, mentor = setup_student_and_mentor(client, app)
    mentor_id = user_id(app, "mentor@test.local")
    _, rel_id = _request_and_accept(client, student, mentor, mentor_id)
    _set_status(client, admin, mentor_id, "suspended")

    # Meanwhile the student asks a second mentor for help.
    register(client, "mentor2@test.local", role="mentor", display_name="Mentor Two")
    from tests.test_api_flows import approve_mentor, put_mentor_profile
    approve_mentor(client, admin, app, "mentor2@test.local")
    mentor2 = bearer(client, "mentor2@test.local")
    put_mentor_profile(client, mentor2)
    client.post(f"/api/v1/admin/mentors/{user_id(app, 'mentor2@test.local')}/verify",
                headers=admin, json={"is_verified": True})
    asked = client.post("/api/v1/students/me/mentorship-requests", headers=student, json={
        "mentor_id": user_id(app, "mentor2@test.local"),
        "problem_statement": "New help", "career_goal": "Analyst", "expected_outcome": "Plan",
    })
    assert asked.status_code == 201, asked.get_json()

    _set_status(client, admin, mentor_id, "active")
    assert _rel(app, rel_id)[0] == "cancelled"
    assert "Your mentorship is active again" not in _titles(client, student)


def test_reactivation_respects_capacity_and_only_the_latest_suspension(client, app):
    admin, student, mentor = setup_student_and_mentor(client, app)
    mentor_id = user_id(app, "mentor@test.local")
    _, first_rel = _request_and_accept(client, student, mentor, mentor_id)

    # First suspension and reactivation round trip.
    _set_status(client, admin, mentor_id, "suspended")
    _set_status(client, admin, mentor_id, "active")
    assert _rel(app, first_rel)[0] == "active"

    # Second student joins, then the mentor is suspended again with capacity cut to 1.
    register(client, "other@test.local")
    other = bearer(client, "other@test.local")
    put_student_profile(client, other)
    _, second_rel = _request_and_accept(client, other, mentor, mentor_id)
    _set_status(client, admin, mentor_id, "suspended")
    with app.app_context():
        db.session.get(User, uuid.UUID(mentor_id)).mentor_profile.max_mentees = 1
        db.session.commit()

    _set_status(client, admin, mentor_id, "active")
    statuses = sorted([_rel(app, first_rel)[0], _rel(app, second_rel)[0]])
    assert statuses == ["active", "cancelled"]
    with app.app_context():
        assert db.session.get(User, uuid.UUID(mentor_id)).mentor_profile.active_mentee_count == 1


def test_reactivating_mentor_without_mentees_still_works(client, app):
    admin, _student, _mentor = setup_student_and_mentor(client, app)
    mentor_id = user_id(app, "mentor@test.local")
    _set_status(client, admin, mentor_id, "deactivated")
    _set_status(client, admin, mentor_id, "active")
