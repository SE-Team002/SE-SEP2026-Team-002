import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.db import dumps, many, mentor_profile, one, public_mentor, public_relationship, public_request, session
from app.security import current_user, only_self

router = APIRouter(tags=["mentors"])

MENTOR_FIELDS = {
    "currentRole": "current_role",
    "company": "company",
    "industry": "industry",
    "yearsExperience": "years_experience",
    "specializations": "specializations",
    "skills": "skills",
    "bio": "bio",
    "linkedinUrl": "linkedin_url",
    "isAvailable": "is_available",
    "maxMentees": "max_mentees",
    "preferredCommunication": "preferred_communication",
    "category": "category",
    "degreeTrack": "degree_track",
    "graduationYear": "graduation_year",
    "csrPartnerOrg": "csr_partner_org",
}
JSON_FIELDS = {"specializations", "skills"}
BOOL_FIELDS = {"isAvailable"}


class MentorPatch(BaseModel):
    currentRole: str | None = None
    company: str | None = None
    industry: str | None = None
    yearsExperience: int | None = None
    specializations: list[str] | None = None
    skills: list[str] | None = None
    bio: str | None = None
    linkedinUrl: str | None = None
    isAvailable: bool | None = None
    maxMentees: int | None = None
    preferredCommunication: str | None = None
    category: str | None = None
    degreeTrack: str | None = None
    graduationYear: int | None = None
    csrPartnerOrg: str | None = None


def paginate(rows: list, page: int, page_size: int) -> dict:
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)
    total = len(rows)
    start = (page - 1) * page_size
    total_pages = max(1, (total + page_size - 1) // page_size)
    return {
        "data": rows[start:start + page_size],
        "total": total,
        "page": page,
        "pageSize": page_size,
        "totalPages": total_pages,
    }


@router.get("/mentors/{mentor_id}/profile")
def get_profile(mentor_id: str, user: dict = Depends(current_user)):
    only_self(user, mentor_id)
    with session() as conn:
        row = mentor_profile(conn, mentor_id)
        if not row:
            raise HTTPException(status_code=404, detail="Mentor profile not found")
        return public_mentor(row)


@router.put("/mentors/{mentor_id}/profile")
def update_profile(mentor_id: str, body: MentorPatch, user: dict = Depends(current_user)):
    only_self(user, mentor_id)
    changes = body.model_dump(exclude_unset=True)
    with session() as conn:
        row = mentor_profile(conn, mentor_id)
        if not row:
            raise HTTPException(status_code=404, detail="Mentor profile not found")
        for key, value in changes.items():
            column = MENTOR_FIELDS[key]
            if key in JSON_FIELDS:
                stored = dumps(value)
            elif key in BOOL_FIELDS:
                stored = 1 if value else 0
            else:
                stored = value
            conn.execute(f"UPDATE mentor_profiles SET {column} = ? WHERE user_id = ?", (stored, mentor_id))
        return public_mentor(mentor_profile(conn, mentor_id))


@router.get("/mentors")
def browse(
    industry: str | None = None,
    skill: str | None = None,
    available: bool | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    _user: dict = Depends(current_user),
):
    with session() as conn:
        rows = many(conn, "SELECT * FROM mentor_profiles ORDER BY company, current_role")
        listed = []
        for row in rows:
            item = public_mentor(row)
            if industry and item["industry"].lower() != industry.lower():
                continue
            if skill and skill.lower() not in [s.lower() for s in item["skills"]]:
                continue
            if available is not None and item["isAvailable"] != available:
                continue
            listed.append(item)
        return paginate(listed, page, pageSize)


class MentorDecision(BaseModel):
    decision: str
    message: str | None = None


@router.get("/mentors/{mentor_id}/requests")
def incoming(mentor_id: str, user: dict = Depends(current_user)):
    only_self(user, mentor_id)
    with session() as conn:
        rows = many(
            conn,
            "SELECT * FROM mentorship_requests WHERE mentor_id = ? ORDER BY created_at DESC",
            (mentor_id,),
        )
        return [public_request(conn, row) for row in rows]


@router.post("/requests/{request_id}/mentor-respond")
def respond(request_id: str, body: MentorDecision, user: dict = Depends(current_user)):
    if user["role"] != "mentor":
        raise HTTPException(status_code=403, detail="Only the mentor can respond")
    if body.decision not in ("accept", "reject"):
        raise HTTPException(status_code=400, detail="Decision must be accept or reject")
    with session() as conn:
        row = one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,))
        if not row or row["mentor_id"] != user["id"]:
            raise HTTPException(status_code=404, detail="Request not found")
        if row["status"] != "pending":
            raise HTTPException(status_code=409, detail="This request was already answered")
        status = "mentor_accepted" if body.decision == "accept" else "rejected"
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            """
            UPDATE mentorship_requests
            SET status = ?, mentor_response = ?, updated_at = ?
            WHERE id = ?
            """,
            (status, (body.message or "").strip() or None, now, request_id),
        )
        return public_request(conn, one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,)))


@router.get("/mentors/{mentor_id}/relationships")
def relationships(mentor_id: str, user: dict = Depends(current_user)):
    only_self(user, mentor_id)
    with session() as conn:
        rows = many(
            conn,
            "SELECT * FROM relationships WHERE mentor_id = ? ORDER BY start_date DESC",
            (mentor_id,),
        )
        return [public_relationship(conn, row) for row in rows]


class ProgressBody(BaseModel):
    goalsAchieved: str
    areasOfImprovement: str
    overallProgress: str
    recommendation: str | None = None


def _progress(row) -> dict:
    return {
        "id": row["id"],
        "relationshipId": row["relationship_id"],
        "mentorId": row["mentor_id"],
        "reportDate": row["report_date"],
        "goalsAchieved": row["goals_achieved"],
        "areasOfImprovement": row["areas_of_improvement"],
        "overallProgress": row["overall_progress"],
        "recommendation": row["recommendation"],
    }


@router.post("/relationships/{relationship_id}/progress-reports")
def submit_progress(relationship_id: str, body: ProgressBody, user: dict = Depends(current_user)):
    if body.overallProgress not in ("on_track", "needs_attention", "excellent"):
        raise HTTPException(status_code=400, detail="Progress must be on_track, needs_attention, or excellent")
    if not body.goalsAchieved.strip() or not body.areasOfImprovement.strip():
        raise HTTPException(status_code=400, detail="Say what moved forward and what still needs work")
    with session() as conn:
        rel = one(conn, "SELECT * FROM relationships WHERE id = ?", (relationship_id,))
        if not rel or rel["mentor_id"] != user["id"] or rel["status"] != "active":
            raise HTTPException(status_code=404, detail="Active mentorship not found")
        report_id = str(uuid.uuid4())
        today = datetime.now(timezone.utc).date().isoformat()
        conn.execute(
            """
            INSERT INTO progress_reports (
                id, relationship_id, mentor_id, report_date, goals_achieved,
                areas_of_improvement, overall_progress, recommendation
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report_id,
                relationship_id,
                user["id"],
                today,
                body.goalsAchieved.strip(),
                body.areasOfImprovement.strip(),
                body.overallProgress,
                (body.recommendation or "").strip() or None,
            ),
        )
        return _progress(one(conn, "SELECT * FROM progress_reports WHERE id = ?", (report_id,)))


@router.get("/relationships/{relationship_id}/progress-reports")
def list_progress(relationship_id: str, user: dict = Depends(current_user)):
    with session() as conn:
        rel = one(conn, "SELECT * FROM relationships WHERE id = ?", (relationship_id,))
        if not rel:
            raise HTTPException(status_code=404, detail="Mentorship not found")
        if user["id"] not in (rel["mentor_id"], rel["student_id"]) and user["role"] not in ("admin", "iic"):
            raise HTTPException(status_code=403, detail="This mentorship is not yours")
        rows = many(
            conn,
            "SELECT * FROM progress_reports WHERE relationship_id = ? ORDER BY report_date DESC",
            (relationship_id,),
        )
        return [_progress(row) for row in rows]
