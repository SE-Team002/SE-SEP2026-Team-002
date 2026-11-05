from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db import dumps, public_student, session, student_profile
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
