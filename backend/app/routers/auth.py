import os
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db import mentor_profile, session, student_profile, user_by_email
from app.security import as_public, check_password, current_user, hash_password, make_token

router = APIRouter(prefix="/auth", tags=["auth"])


class RegisterBody(BaseModel):
    name: str
    email: str
    password: str
    role: str


class LoginBody(BaseModel):
    email: str
    password: str


def _blank_student(conn, user_id: str) -> None:
    conn.execute(
        """
        INSERT INTO student_profiles (
            id, user_id, roll_number, degree, level, cgpa,
            completed_courses, career_goal, target_roles, target_industries, skills, bio
        ) VALUES (?, ?, '', 'BS Data Science', '', 0, '[]', '', '[]', '[]', '[]', '')
        """,
        (str(uuid.uuid4()), user_id),
    )


def _blank_mentor(conn, user_id: str, source: str = "bs_alumni_portal") -> None:
    conn.execute(
        """
        INSERT INTO mentor_profiles (
            id, user_id, current_role, company, industry, years_experience,
            specializations, skills, bio, is_available, max_mentees, active_mentee_count,
            preferred_communication, category, source, is_verified
        ) VALUES (?, ?, '', '', '', 0, '[]', '[]', '', 1, 1, 0, 'async_messaging', 'bs_alumni', ?, 0)
        """,
        (str(uuid.uuid4()), user_id, source),
    )


def _email_ok(email: str) -> bool:
    parts = email.split("@")
    return len(parts) == 2 and "." in parts[1] and " " not in email


def create_account(conn, name: str, email: str, password: str, role: str, source: str = "bs_alumni_portal"):
    email = email.strip().lower()
    if not _email_ok(email):
        raise HTTPException(status_code=400, detail="Enter a valid email")
    if user_by_email(conn, email):
        raise HTTPException(status_code=409, detail="That email is already registered")
    if role not in ("student", "mentor", "admin"):
        raise HTTPException(status_code=400, detail="Role must be student, mentor, or admin")
    if len(password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    conn.execute(
        "INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (user_id, email, name.strip(), hash_password(password), role, now),
    )
    if role == "student":
        _blank_student(conn, user_id)
    elif role == "mentor":
        _blank_mentor(conn, user_id, source)
    user = {
        "id": user_id,
        "email": email,
        "name": name.strip(),
        "role": role,
        "created_at": now,
    }
    return {"token": make_token(user_id, role), "user": as_public(user)}


@router.post("/register")
def register(body: RegisterBody):
    if body.role not in ("student", "mentor"):
        raise HTTPException(status_code=400, detail="You can register as a student or a mentor")
    with session() as conn:
        return create_account(conn, body.name, body.email, body.password, body.role)


@router.post("/login")
def login(body: LoginBody):
    email = body.email.strip().lower()
    with session() as conn:
        user = user_by_email(conn, email)
        if not user or not check_password(body.password, user["password_hash"]):
            raise HTTPException(status_code=401, detail="Email or password is wrong")
        return {"token": make_token(user["id"], user["role"]), "user": as_public(user)}


@router.post("/logout")
def logout(_user: dict = Depends(current_user)):
    return {"ok": True}


@router.get("/me")
def me(user: dict = Depends(current_user)):
    return as_public(user)


def seed_admin() -> None:
    email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
    password = os.environ.get("ADMIN_PASSWORD", "")
    if not email or not password:
        return
    with session() as conn:
        if user_by_email(conn, email):
            return
        create_account(conn, os.environ.get("ADMIN_NAME", "MentorLink admin"), email, password, "admin")


def ensure_profile(conn, user_id: str, role: str):
    if role == "student" and not student_profile(conn, user_id):
        _blank_student(conn, user_id)
    if role == "mentor" and not mentor_profile(conn, user_id):
        _blank_mentor(conn, user_id)
