import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db import many, one, public_meeting, session
from app.security import current_user

router = APIRouter(tags=["meetings"])

REASONS = {"mentor_unresponsive", "infrequent_guidance", "goal_pivot", "other"}


class ScheduleBody(BaseModel):
    scheduledDate: str | None = None
    notes: str | None = None


class LogBody(BaseModel):
    sessionTopic: str
    notes: str | None = None


class ReallotBody(BaseModel):
    relationshipId: str
    reason: str
    notes: str | None = None


def _pair(conn, user: dict, relationship_id: str):
    row = one(conn, "SELECT * FROM relationships WHERE id = ?", (relationship_id,))
    if not row or row["status"] != "active":
        raise HTTPException(status_code=404, detail="No active mentorship")
    if user["id"] not in (row["student_id"], row["mentor_id"]):
        raise HTTPException(status_code=403, detail="This mentorship is not yours")
    return row


def _meeting_for(conn, user: dict, meeting_id: str):
    meeting = one(conn, "SELECT * FROM meetings WHERE id = ?", (meeting_id,))
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    _pair(conn, user, meeting["relationship_id"])
    return meeting


@router.get("/students/{student_id}/meetings")
def student_meetings(student_id: str, user: dict = Depends(current_user)):
    if user["id"] != student_id and user["role"] not in ("admin", "iic"):
        raise HTTPException(status_code=403, detail="You cannot open someone else's record")
    with session() as conn:
        rows = many(
            conn,
            """
            SELECT meetings.* FROM meetings
            JOIN relationships ON relationships.id = meetings.relationship_id
            WHERE relationships.student_id = ?
            ORDER BY meetings.meeting_number
            """,
            (student_id,),
        )
        return [public_meeting(row) for row in rows]


@router.get("/mentors/{mentor_id}/meetings")
def mentor_meetings(mentor_id: str, user: dict = Depends(current_user)):
    if user["id"] != mentor_id and user["role"] not in ("admin", "iic"):
        raise HTTPException(status_code=403, detail="You cannot open someone else's record")
    with session() as conn:
        rows = many(
            conn,
            """
            SELECT meetings.* FROM meetings
            JOIN relationships ON relationships.id = meetings.relationship_id
            WHERE relationships.mentor_id = ?
            ORDER BY meetings.meeting_number
            """,
            (mentor_id,),
        )
        return [public_meeting(row) for row in rows]


@router.post("/relationships/{relationship_id}/meetings")
def schedule(relationship_id: str, body: ScheduleBody, user: dict = Depends(current_user)):
    with session() as conn:
        _pair(conn, user, relationship_id)
        count = one(conn, "SELECT COUNT(*) AS n FROM meetings WHERE relationship_id = ?", (relationship_id,))
        number = (count["n"] if count else 0) + 1
        meeting_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            """
            INSERT INTO meetings (
                id, relationship_id, meeting_number, status, scheduled_date, notes, created_at
            ) VALUES (?, ?, ?, 'scheduled', ?, ?, ?)
            """,
            (meeting_id, relationship_id, number, body.scheduledDate, (body.notes or "").strip() or None, now),
        )
        conn.execute(
            "UPDATE relationships SET meeting_count = ?, next_meeting_due = ? WHERE id = ?",
            (number, body.scheduledDate, relationship_id),
        )
        return public_meeting(one(conn, "SELECT * FROM meetings WHERE id = ?", (meeting_id,)))


def _confirm(meeting_id: str, user: dict, side: str):
    with session() as conn:
        meeting = _meeting_for(conn, user, meeting_id)
        rel = one(conn, "SELECT * FROM relationships WHERE id = ?", (meeting["relationship_id"],))
        if side == "student" and user["id"] != rel["student_id"]:
            raise HTTPException(status_code=403, detail="Only the student can confirm this")
        if side == "mentor" and user["id"] != rel["mentor_id"]:
            raise HTTPException(status_code=403, detail="Only the mentor can confirm this")
        student_done = side == "student" or meeting["status"] in ("confirmed_student", "both_confirmed")
        mentor_done = side == "mentor" or meeting["status"] in ("confirmed_mentor", "both_confirmed")
        if student_done and mentor_done:
            status = "both_confirmed"
        elif student_done:
            status = "confirmed_student"
        else:
            status = "confirmed_mentor"
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE meetings SET status = ?, confirmed_at = ? WHERE id = ?",
            (status, now if status == "both_confirmed" else meeting["confirmed_at"], meeting_id),
        )
        return public_meeting(one(conn, "SELECT * FROM meetings WHERE id = ?", (meeting_id,)))


@router.post("/meetings/{meeting_id}/student-confirm")
def student_confirm(meeting_id: str, user: dict = Depends(current_user)):
    return _confirm(meeting_id, user, "student")


@router.post("/meetings/{meeting_id}/mentor-confirm")
def mentor_confirm(meeting_id: str, user: dict = Depends(current_user)):
    return _confirm(meeting_id, user, "mentor")


@router.post("/meetings/{meeting_id}/log")
def submit_log(meeting_id: str, body: LogBody, user: dict = Depends(current_user)):
    topic = body.sessionTopic.strip()
    if not topic:
        raise HTTPException(status_code=400, detail="A session topic is required")
    with session() as conn:
        meeting = _meeting_for(conn, user, meeting_id)
        rel = one(conn, "SELECT * FROM relationships WHERE id = ?", (meeting["relationship_id"],))
        submitted_by = "student" if user["id"] == rel["student_id"] else "mentor"
        existing = one(
            conn,
            "SELECT * FROM session_logs WHERE meeting_id = ? AND submitted_by = ?",
            (meeting_id, submitted_by),
        )
        now = datetime.now(timezone.utc).isoformat()
        if existing:
            conn.execute(
                "UPDATE session_logs SET session_topic = ?, notes = ? WHERE id = ?",
                (topic, body.notes, existing["id"]),
            )
            log_id = existing["id"]
        else:
            log_id = str(uuid.uuid4())
            conn.execute(
                """
                INSERT INTO session_logs (
                    id, meeting_id, submitted_by, session_topic, notes, attendance_confirmed, created_at
                ) VALUES (?, ?, ?, ?, ?, 1, ?)
                """,
                (log_id, meeting_id, submitted_by, topic, body.notes, now),
            )
        flag = "student_feedback_submitted" if submitted_by == "student" else "mentor_feedback_submitted"
        conn.execute(f"UPDATE meetings SET {flag} = 1 WHERE id = ?", (meeting_id,))
        both = one(conn, "SELECT * FROM meetings WHERE id = ?", (meeting_id,))
        if both["student_feedback_submitted"] and both["mentor_feedback_submitted"]:
            conn.execute("UPDATE meetings SET status = 'completed' WHERE id = ?", (meeting_id,))
        row = one(conn, "SELECT * FROM session_logs WHERE id = ?", (log_id,))
        return {
            "id": row["id"],
            "meetingId": row["meeting_id"],
            "submittedBy": row["submitted_by"],
            "sessionTopic": row["session_topic"],
            "notes": row["notes"],
            "attendanceConfirmed": bool(row["attendance_confirmed"]),
            "createdAt": row["created_at"],
        }


@router.get("/meetings/{meeting_id}/log")
def get_log(meeting_id: str, user: dict = Depends(current_user)):
    with session() as conn:
        _meeting_for(conn, user, meeting_id)
        row = one(
            conn,
            "SELECT * FROM session_logs WHERE meeting_id = ? ORDER BY created_at DESC",
            (meeting_id,),
        )
        if not row:
            raise HTTPException(status_code=404, detail="No session log yet")
        return {
            "id": row["id"],
            "meetingId": row["meeting_id"],
            "submittedBy": row["submitted_by"],
            "sessionTopic": row["session_topic"],
            "notes": row["notes"],
            "attendanceConfirmed": bool(row["attendance_confirmed"]),
            "createdAt": row["created_at"],
        }


@router.post("/mentorship/reallot")
def reallot(body: ReallotBody, user: dict = Depends(current_user)):
    if body.reason not in REASONS:
        raise HTTPException(status_code=400, detail="Pick one of the listed reasons")
    with session() as conn:
        rel = _pair(conn, user, body.relationshipId)
        if user["id"] != rel["student_id"]:
            raise HTTPException(status_code=403, detail="Only the student can ask for a new mentor")
        record_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            """
            INSERT INTO reallotments (
                id, relationship_id, student_id, reason, notes, status, created_at
            ) VALUES (?, ?, ?, ?, ?, 'submitted', ?)
            """,
            (record_id, rel["id"], user["id"], body.reason, (body.notes or "").strip() or None, now),
        )
        row = one(conn, "SELECT * FROM reallotments WHERE id = ?", (record_id,))
        return {
            "id": row["id"],
            "relationshipId": row["relationship_id"],
            "studentId": row["student_id"],
            "reason": row["reason"],
            "notes": row["notes"],
            "status": row["status"],
            "reallottedMentorId": row["reallotted_mentor_id"],
            "createdAt": row["created_at"],
        }
