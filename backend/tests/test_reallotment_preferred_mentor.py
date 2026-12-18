"""Reallotment option 1: the student may name a preferred next mentor."""

import uuid

from app.extensions import db
from app.models.user import User
from tests.test_api_flows import (
    approve_mentor,
    bearer,
    create_relationship,
    put_mentor_profile,
    register,
    setup_student_and_mentor,
)

REASON = {
    "reason_category": "domain_pivot",
    "detailed_justification": "My interests have shifted toward machine learning.",
}


def _setup(client, app):
    admin_headers, student_headers, _ = setup_student_and_mentor(
        client, app, mentor_email="mentor1@test.local"
    )
    ids = {}
    for email in ("mentor2@test.local", "mentor3@test.local"):
        register(client, email, role="mentor", display_name=email.split("@")[0])
        ids[email] = approve_mentor(client, admin_headers, app, email)
        assert put_mentor_profile(client, bearer(client, email)).status_code == 201
    rel_id = create_relationship(app, "student@test.local", "mentor1@test.local", status="active")
    return admin_headers, student_headers, rel_id, ids


def _request(client, headers, rel_id, **extra):
    return client.post(
        f"/api/v1/mentorships/{rel_id}/reallotment-requests",
        headers=headers,
        json={**REASON, **extra},
    )


def test_student_preference_is_validated_shown_and_used(client, app):
    admin_headers, student_headers, rel_id, ids = _setup(client, app)
    with app.app_context():
        current_id = str(User.query.filter_by(email="mentor1@test.local").one().id)

    assert _request(client, student_headers, rel_id, preferred_mentor_id="not-a-uuid").status_code == 400
    same = _request(client, student_headers, rel_id, preferred_mentor_id=current_id)
    assert same.status_code == 400
    assert "different from the current mentor" in same.get_json()["message"]

    preferred_id = ids["mentor3@test.local"]
    created = _request(client, student_headers, rel_id, preferred_mentor_id=preferred_id)
    assert created.status_code == 201, created.get_json()
    request_id = created.get_json()["data"]["reallotment_request"]["id"]
    assert created.get_json()["data"]["reallotment_request"]["preferred_mentor_id"] == preferred_id

    listed = client.get("/api/v1/admin/reallotment-requests", headers=admin_headers)
    row = listed.get_json()["data"]["reallotment_requests"][0]
    assert row["preferred_mentor"]["id"] == preferred_id
    assert row["preferred_mentor"]["can_allot"] is True

    approved = client.post(
        f"/api/v1/admin/reallotment-requests/{request_id}/approve",
        headers=admin_headers,
        json={"use_preferred": True},
    )
    assert approved.status_code == 200, approved.get_json()
    assert approved.get_json()["data"]["new_mentor"]["id"] == preferred_id

    inbox = client.get("/api/v1/mentors/me/allotments", headers=bearer(client, "mentor3@test.local"))
    allotments = inbox.get_json()["data"]["allotments"]
    assert len(allotments) == 1 and allotments[0]["requested_by_student"] is True


def test_unavailable_preference_blocks_only_the_preferred_approval(client, app):
    admin_headers, student_headers, rel_id, ids = _setup(client, app)
    preferred_id = ids["mentor3@test.local"]
    created = _request(client, student_headers, rel_id, preferred_mentor_id=preferred_id)
    request_id = created.get_json()["data"]["reallotment_request"]["id"]

    with app.app_context():
        mentor = db.session.get(User, uuid.UUID(preferred_id))
        mentor.mentor_profile.is_available = False
        db.session.commit()

    row = client.get("/api/v1/admin/reallotment-requests", headers=admin_headers).get_json()[
        "data"
    ]["reallotment_requests"][0]
    assert row["preferred_mentor"]["can_allot"] is False
    assert row["preferred_mentor"]["unavailable_reason"]

    blocked = client.post(
        f"/api/v1/admin/reallotment-requests/{request_id}/approve",
        headers=admin_headers,
        json={"use_preferred": True},
    )
    assert blocked.status_code == 409

    auto = client.post(
        f"/api/v1/admin/reallotment-requests/{request_id}/approve",
        headers=admin_headers,
        json={},
    )
    assert auto.status_code == 200
    assert auto.get_json()["data"]["new_mentor"]["id"] == ids["mentor2@test.local"]


def test_request_without_preference_still_works(client, app):
    _, student_headers, rel_id, _ = _setup(client, app)
    created = _request(client, student_headers, rel_id)
    assert created.status_code == 201
    assert created.get_json()["data"]["reallotment_request"]["preferred_mentor_id"] is None
