import uuid
from collections import Counter
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.db import (
    dumps,
    many,
    mentor_profile,
    one,
    public_mentor,
    public_request,
    public_user,
    session,
)
from app.routers.auth import create_account
from app.security import current_user, require_admin

router = APIRouter(prefix="/admin", tags=["admin"])


class NoteBody(BaseModel):
    notes: str | None = None


class ReasonBody(BaseModel):
    reason: str


class NewMentor(BaseModel):
    name: str
    email: str
    password: str | None = None
    currentRole: str | None = None
    company: str | None = None
    industry: str | None = None
    yearsExperience: int | None = None
    skills: list[str] | None = None
    specializations: list[str] | None = None
    bio: str | None = None
    category: str | None = None
    degreeTrack: str | None = None
    graduationYear: int | None = None
    csrPartnerOrg: str | None = None
    source: str | None = None
    maxMentees: int | None = None


def _page(rows: list, page: int, page_size: int) -> dict:
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)
    total = len(rows)
    start = (page - 1) * page_size
    return {
        "data": rows[start:start + page_size],
        "total": total,
        "page": page,
        "pageSize": page_size,
        "totalPages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/requests/pending")
def pending(page: int = Query(1, ge=1), pageSize: int = Query(20, ge=1, le=100), user: dict = Depends(current_user)):
    require_admin(user)
    with session() as conn:
        rows = many(
            conn,
            "SELECT * FROM mentorship_requests WHERE status = 'mentor_accepted' ORDER BY updated_at",
        )
        return _page([public_request(conn, row) for row in rows], page, pageSize)


@router.get("/requests")
def all_requests(
    status: str | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    user: dict = Depends(current_user),
):
    require_admin(user)
    with session() as conn:
        if status:
            rows = many(conn, "SELECT * FROM mentorship_requests WHERE status = ? ORDER BY created_at DESC", (status,))
        else:
            rows = many(conn, "SELECT * FROM mentorship_requests ORDER BY created_at DESC")
        return _page([public_request(conn, row) for row in rows], page, pageSize)


@router.post("/requests/{request_id}/approve")
def approve(request_id: str, body: NoteBody, user: dict = Depends(current_user)):
    require_admin(user)
    with session() as conn:
        row = one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,))
        if not row:
            raise HTTPException(status_code=404, detail="Request not found")
        if row["status"] != "mentor_accepted":
            raise HTTPException(status_code=409, detail="The mentor has to accept before an admin can approve")
        mentor = mentor_profile(conn, row["mentor_id"])
        if not mentor or (mentor["active_mentee_count"] or 0) >= (mentor["max_mentees"] or 1):
            raise HTTPException(status_code=409, detail="This mentor has no open slot")
        existing = one(
            conn,
            "SELECT id FROM relationships WHERE student_id = ? AND status = 'active'",
            (row["student_id"],),
        )
        if existing:
            raise HTTPException(status_code=409, detail="This student already has an active mentor")
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE mentorship_requests SET status = 'approved', admin_notes = ?, updated_at = ? WHERE id = ?",
            ((body.notes or "").strip() or None, now, request_id),
        )
        relationship_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO relationships (
                id, request_id, student_id, mentor_id, status, primary_goal,
                meeting_frequency, start_date, meeting_count
            ) VALUES (?, ?, ?, ?, 'active', ?, 'monthly', ?, 0)
            """,
            (relationship_id, request_id, row["student_id"], row["mentor_id"], row["career_goal"], now),
        )
        count = (mentor["active_mentee_count"] or 0) + 1
        available = 0 if count >= (mentor["max_mentees"] or 1) else 1
        conn.execute(
            "UPDATE mentor_profiles SET active_mentee_count = ?, is_available = ? WHERE user_id = ?",
            (count, available, row["mentor_id"]),
        )
        return public_request(conn, one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,)))


@router.post("/requests/{request_id}/reject")
def reject(request_id: str, body: ReasonBody, user: dict = Depends(current_user)):
    require_admin(user)
    reason = body.reason.strip()
    if not reason:
        raise HTTPException(status_code=400, detail="A reason is required")
    with session() as conn:
        row = one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,))
        if not row:
            raise HTTPException(status_code=404, detail="Request not found")
        if row["status"] in ("approved", "rejected"):
            raise HTTPException(status_code=409, detail="This request is already closed")
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE mentorship_requests SET status = 'rejected', admin_notes = ?, updated_at = ? WHERE id = ?",
            (reason, now, request_id),
        )
        return public_request(conn, one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,)))


def _apply_mentor_fields(conn, user_id: str, body: NewMentor) -> None:
    mapping = {
        "currentRole": "current_role",
        "company": "company",
        "industry": "industry",
        "yearsExperience": "years_experience",
        "bio": "bio",
        "category": "category",
        "degreeTrack": "degree_track",
        "graduationYear": "graduation_year",
        "csrPartnerOrg": "csr_partner_org",
        "source": "source",
        "maxMentees": "max_mentees",
    }
    data = body.model_dump(exclude_unset=True)
    for key, column in mapping.items():
        if key in data and data[key] is not None:
            conn.execute(f"UPDATE mentor_profiles SET {column} = ? WHERE user_id = ?", (data[key], user_id))
    if body.skills is not None:
        conn.execute("UPDATE mentor_profiles SET skills = ? WHERE user_id = ?", (dumps(body.skills), user_id))
    if body.specializations is not None:
        conn.execute(
            "UPDATE mentor_profiles SET specializations = ? WHERE user_id = ?",
            (dumps(body.specializations), user_id),
        )


def _add_mentor(body: NewMentor, source: str):
    if not body.password or len(body.password) < 8:
        raise HTTPException(status_code=400, detail="Password is required so the mentor can log in")
    with session() as conn:
        created = create_account(conn, body.name, body.email, body.password, "mentor", source)
        _apply_mentor_fields(conn, created["user"]["id"], body)
        if source == "external":
            conn.execute(
                "UPDATE mentor_profiles SET source = 'external', is_verified = 0 WHERE user_id = ?",
                (created["user"]["id"],),
            )
        return public_mentor(mentor_profile(conn, created["user"]["id"]))


@router.get("/stats")
def stats(user: dict = Depends(current_user)):
    require_admin(user)
    with session() as conn:
        students = one(conn, "SELECT COUNT(*) AS n FROM users WHERE role = 'student'")["n"]
        mentors = one(conn, "SELECT COUNT(*) AS n FROM users WHERE role = 'mentor'")["n"]
        active = one(conn, "SELECT COUNT(*) AS n FROM relationships WHERE status = 'active'")["n"]
        completed = one(conn, "SELECT COUNT(*) AS n FROM relationships WHERE status = 'completed'")["n"]
        meetings = one(conn, "SELECT COUNT(*) AS n FROM meetings")["n"]
        reallot = one(conn, "SELECT COUNT(*) AS n FROM reallotments")["n"]
        requests = one(conn, "SELECT COUNT(*) AS n FROM mentorship_requests")["n"]
        approved = one(conn, "SELECT COUNT(*) AS n FROM mentorship_requests WHERE status = 'approved'")["n"]
        industries = many(
            conn,
            """
            SELECT mentor_profiles.industry AS industry, COUNT(*) AS n
            FROM relationships
            JOIN mentor_profiles ON mentor_profiles.user_id = relationships.mentor_id
            WHERE relationships.status = 'active' AND mentor_profiles.industry != ''
            GROUP BY mentor_profiles.industry
            ORDER BY n DESC
            """,
        )
        pairs = many(conn, "SELECT start_date FROM relationships")
        meets = many(conn, "SELECT created_at FROM meetings")
        by_month: Counter = Counter()
        new_pairs: Counter = Counter()
        for row in pairs:
            new_pairs[row["start_date"][:7]] += 1
        for row in meets:
            by_month[row["created_at"][:7]] += 1
        months = sorted(set(by_month) | set(new_pairs))
        return {
            "totalStudents": students,
            "totalMentors": mentors,
            "activeMentorships": active,
            "allotmentRate": round((approved / requests) * 100, 1) if requests else 0,
            "completedMentorships": completed,
            "totalMeetings": meetings,
            "reallotmentCount": reallot,
            "popularIndustries": [{"industry": row["industry"], "count": row["n"]} for row in industries],
            "monthlyActivity": [
                {"month": month, "meetings": by_month[month], "newPairs": new_pairs[month]}
                for month in months
            ],
        }


@router.get("/mentors")
def all_mentors(
    category: str | None = None,
    source: str | None = None,
    verified: bool | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    user: dict = Depends(current_user),
):
    require_admin(user)
    with session() as conn:
        rows = [public_mentor(row) for row in many(conn, "SELECT * FROM mentor_profiles ORDER BY company")]
        if category:
            rows = [row for row in rows if row["category"] == category]
        if source:
            rows = [row for row in rows if row["source"] == source]
        if verified is not None:
            rows = [row for row in rows if row["isVerified"] == verified]
        return _page(rows, page, pageSize)


@router.post("/mentors")
def onboard(body: NewMentor, user: dict = Depends(current_user)):
    require_admin(user)
    return _add_mentor(body, body.source or "bs_alumni_portal")


@router.post("/mentors/external")
def external(body: NewMentor, user: dict = Depends(current_user)):
    require_admin(user)
    return _add_mentor(body, "external")


@router.post("/mentors/{mentor_id}/verify")
def verify(mentor_id: str, user: dict = Depends(current_user)):
    require_admin(user)
    with session() as conn:
        row = mentor_profile(conn, mentor_id)
        if not row:
            raise HTTPException(status_code=404, detail="Mentor not found")
        conn.execute("UPDATE mentor_profiles SET is_verified = 1 WHERE user_id = ?", (mentor_id,))
        return {"ok": True}


@router.get("/users")
def users(
    role: str | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    user: dict = Depends(current_user),
):
    require_admin(user)
    with session() as conn:
        if role:
            rows = many(conn, "SELECT * FROM users WHERE role = ? ORDER BY created_at DESC", (role,))
        else:
            rows = many(conn, "SELECT * FROM users ORDER BY created_at DESC")
        return _page([public_user(row) for row in rows], page, pageSize)


@router.post("/relationships/{relationship_id}/terminate")
def terminate(relationship_id: str, body: ReasonBody, user: dict = Depends(current_user)):
    require_admin(user)
    reason = body.reason.strip()
    if not reason:
        raise HTTPException(status_code=400, detail="A reason is required")
    with session() as conn:
        rel = one(conn, "SELECT * FROM relationships WHERE id = ?", (relationship_id,))
        if not rel:
            raise HTTPException(status_code=404, detail="Mentorship not found")
        if rel["status"] != "active":
            raise HTTPException(status_code=409, detail="This mentorship is not active")
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE relationships SET status = 'terminated', end_date = ? WHERE id = ?",
            (now, relationship_id),
        )
        mentor = mentor_profile(conn, rel["mentor_id"])
        if mentor:
            count = max(0, (mentor["active_mentee_count"] or 0) - 1)
            conn.execute(
                "UPDATE mentor_profiles SET active_mentee_count = ?, is_available = 1 WHERE user_id = ?",
                (count, rel["mentor_id"]),
            )
        return {"ok": True, "reason": reason}


@router.get("/reports")
def reports(user: dict = Depends(current_user)):
    require_admin(user)
    with session() as conn:
        progress = many(conn, "SELECT * FROM progress_reports ORDER BY report_date DESC")
        reallotments = many(conn, "SELECT * FROM reallotments ORDER BY created_at DESC")
        return {
            "progressReports": [
                {
                    "id": row["id"],
                    "relationshipId": row["relationship_id"],
                    "mentorId": row["mentor_id"],
                    "reportDate": row["report_date"],
                    "goalsAchieved": row["goals_achieved"],
                    "areasOfImprovement": row["areas_of_improvement"],
                    "overallProgress": row["overall_progress"],
                    "recommendation": row["recommendation"],
                }
                for row in progress
            ],
            "reallotments": [
                {
                    "id": row["id"],
                    "relationshipId": row["relationship_id"],
                    "studentId": row["student_id"],
                    "reason": row["reason"],
                    "notes": row["notes"],
                    "status": row["status"],
                    "createdAt": row["created_at"],
                }
                for row in reallotments
            ],
        }
