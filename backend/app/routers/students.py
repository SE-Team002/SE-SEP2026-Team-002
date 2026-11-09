import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db import (
    dumps,
    loads,
    many,
    mentor_profile,
    one,
    public_mentor,
    public_relationship,
    public_request,
    public_student,
    session,
    student_profile,
    user_by_id,
)
from app.security import current_user, only_self

router = APIRouter(tags=["students"])

STUDENT_FIELDS = {
    "rollNumber": "roll_number",
    "degree": "degree",
    "level": "level",
    "cgpa": "cgpa",
    "completedCourses": "completed_courses",
    "careerGoal": "career_goal",
    "targetRoles": "target_roles",
    "targetIndustries": "target_industries",
    "skills": "skills",
    "bio": "bio",
    "linkedinUrl": "linkedin_url",
    "githubUrl": "github_url",
}
JSON_FIELDS = {"completedCourses", "targetRoles", "targetIndustries", "skills"}


class ProfilePatch(BaseModel):
    rollNumber: str | None = None
    degree: str | None = None
    level: str | None = None
    cgpa: float | None = None
    completedCourses: list[str] | None = None
    careerGoal: str | None = None
    targetRoles: list[str] | None = None
    targetIndustries: list[str] | None = None
    skills: list[str] | None = None
    bio: str | None = None
    linkedinUrl: str | None = None
    githubUrl: str | None = None


@router.get("/students/{student_id}/profile")
def get_profile(student_id: str, user: dict = Depends(current_user)):
    only_self(user, student_id)
    with session() as conn:
        row = student_profile(conn, student_id)
        if not row:
            raise HTTPException(status_code=404, detail="Student profile not found")
        return public_student(row)


@router.put("/students/{student_id}/profile")
def update_profile(student_id: str, body: ProfilePatch, user: dict = Depends(current_user)):
    only_self(user, student_id)
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        return get_profile(student_id, user)
    with session() as conn:
        row = student_profile(conn, student_id)
        if not row:
            raise HTTPException(status_code=404, detail="Student profile not found")
        for key, value in changes.items():
            column = STUDENT_FIELDS[key]
            stored = dumps(value) if key in JSON_FIELDS else value
            conn.execute(f"UPDATE student_profiles SET {column} = ? WHERE user_id = ?", (stored, student_id))
        return public_student(student_profile(conn, student_id))


class RequestBody(BaseModel):
    mentorId: str
    problemStatement: str
    careerGoal: str
    expectedOutcome: str


def _score(student: dict, mentor: dict) -> int:
    goal = (student["career_goal"] or "").lower()
    skills = {s.lower() for s in loads(student["skills"])}
    mentor_skills = {s.lower() for s in loads(mentor["skills"])}
    score = 0
    for skill in skills & mentor_skills:
        score += 2
        if skill in goal:
            score += 1
    industry = (mentor["industry"] or "").lower()
    if industry and industry in goal:
        score += 2
    role = (mentor["current_role"] or "").lower()
    if role and role in goal:
        score += 3
    return score


@router.get("/students/{student_id}/suggested-mentors")
def suggested(student_id: str, user: dict = Depends(current_user)):
    only_self(user, student_id)
    with session() as conn:
        student = student_profile(conn, student_id)
        if not student:
            raise HTTPException(status_code=404, detail="Student profile not found")
        ranked = []
        for mentor in many(conn, "SELECT * FROM mentor_profiles"):
            if not mentor["is_available"]:
                continue
            if (mentor["active_mentee_count"] or 0) >= (mentor["max_mentees"] or 1):
                continue
            ranked.append((_score(student, mentor), mentor))
        ranked.sort(key=lambda pair: pair[0], reverse=True)
        return [public_mentor(row) for score, row in ranked[:5] if score > 0] or [
            public_mentor(row) for _, row in ranked[:3]
        ]


@router.post("/students/{student_id}/requests")
def send_request(student_id: str, body: RequestBody, user: dict = Depends(current_user)):
    only_self(user, student_id)
    if user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only a student can send a request")
    text_fields = (body.problemStatement.strip(), body.careerGoal.strip(), body.expectedOutcome.strip())
    if not all(text_fields):
        raise HTTPException(status_code=400, detail="Say what you need, the goal, and what a good result looks like")
    with session() as conn:
        mentor = mentor_profile(conn, body.mentorId)
        mentor_user = user_by_id(conn, body.mentorId)
        if not mentor or not mentor_user or mentor_user["role"] != "mentor":
            raise HTTPException(status_code=404, detail="Mentor not found")
        if not mentor["is_available"] or (mentor["active_mentee_count"] or 0) >= (mentor["max_mentees"] or 1):
            raise HTTPException(status_code=409, detail="This mentor has no open slot")
        active = one(
            conn,
            "SELECT id FROM relationships WHERE student_id = ? AND status = 'active'",
            (student_id,),
        )
        if active:
            raise HTTPException(status_code=409, detail="You already have an active mentor")
        open_request = one(
            conn,
            """
            SELECT id FROM mentorship_requests
            WHERE student_id = ? AND mentor_id = ? AND status IN ('pending', 'mentor_accepted', 'admin_review')
            """,
            (student_id, body.mentorId),
        )
        if open_request:
            raise HTTPException(status_code=409, detail="You already have an open request with this mentor")
        now = datetime.now(timezone.utc).isoformat()
        request_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO mentorship_requests (
                id, student_id, mentor_id, status, problem_statement, career_goal,
                expected_outcome, created_at, updated_at
            ) VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?)
            """,
            (request_id, student_id, body.mentorId, text_fields[0], text_fields[1], text_fields[2], now, now),
        )
        return public_request(conn, one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,)))


@router.get("/students/{student_id}/requests")
def list_requests(student_id: str, user: dict = Depends(current_user)):
    only_self(user, student_id)
    with session() as conn:
        rows = many(
            conn,
            "SELECT * FROM mentorship_requests WHERE student_id = ? ORDER BY created_at DESC",
            (student_id,),
        )
        return [public_request(conn, row) for row in rows]


@router.get("/students/{student_id}/relationship")
def my_relationship(student_id: str, user: dict = Depends(current_user)):
    only_self(user, student_id)
    with session() as conn:
        row = one(
            conn,
            "SELECT * FROM relationships WHERE student_id = ? AND status = 'active'",
            (student_id,),
        )
        if not row:
            raise HTTPException(status_code=404, detail="No active mentorship")
        return public_relationship(conn, row)
