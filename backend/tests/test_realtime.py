"""Socket.IO chat: auth on connect, room membership, and message push."""

from app.extensions import socketio
from tests.test_action_plan_phases import _make_active_rel, _setup_admin_student_mentor


def _token(headers):
    return headers["Authorization"].split(" ", 1)[1]


def test_connect_requires_valid_access_token(app, client):
    bad = socketio.test_client(app, flask_test_client=client, auth={"token": "nope"})
    assert not bad.is_connected()

    anonymous = socketio.test_client(app, flask_test_client=client)
    assert not anonymous.is_connected()


def test_pair_member_receives_new_messages(app, client):
    admin_headers, student_headers, mentor_headers = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)

    mentor_socket = socketio.test_client(
        app, flask_test_client=client, auth={"token": _token(mentor_headers)}
    )
    assert mentor_socket.is_connected()
    assert mentor_socket.emit("join", {"relationship_id": rel_id}, callback=True) == {"ok": True}

    res = client.post(
        f"/api/v1/mentorships/{rel_id}/messages",
        headers=student_headers,
        json={"body": "hello mentor"},
    )
    assert res.status_code == 201

    pushed = [e for e in mentor_socket.get_received() if e["name"] == "message:new"]
    assert len(pushed) == 1
    assert pushed[0]["args"][0]["body"] == "hello mentor"
    assert pushed[0]["args"][0]["id"] == res.get_json()["data"]["message"]["id"]
    mentor_socket.disconnect()


def test_outsider_cannot_join_room(app, client):
    admin_headers, _, _ = _setup_admin_student_mentor(client, app)
    rel_id = _make_active_rel(app)

    # Admin tokens are refused at connect (chat is pair-only).
    admin_socket = socketio.test_client(
        app, flask_test_client=client, auth={"token": _token(admin_headers)}
    )
    assert not admin_socket.is_connected()

    from tests.test_action_plan_phases import _bearer, _register

    _register(client, "outsider@test.local", role="student", display_name="Outsider")
    outsider = socketio.test_client(
        app, flask_test_client=client, auth={"token": _token(_bearer(client, "outsider@test.local"))}
    )
    assert outsider.is_connected()
    assert outsider.emit("join", {"relationship_id": rel_id}, callback=True) == {
        "ok": False,
        "error": "forbidden",
    }
    outsider.disconnect()
