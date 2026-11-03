"""SQLite helpers. One file on disk, no separate database server."""

import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def database_path() -> str:
    return os.environ.get("DATABASE_PATH", str(BASE_DIR / "mentorlink.db"))


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(database_path())
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def session():
    conn = connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS student_profiles (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
                roll_number TEXT,
                degree TEXT,
                level TEXT,
                cgpa REAL,
                completed_courses TEXT,
                career_goal TEXT,
                target_roles TEXT,
                target_industries TEXT,
                skills TEXT,
                bio TEXT,
                linkedin_url TEXT,
                github_url TEXT
            );

            CREATE TABLE IF NOT EXISTS mentor_profiles (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
                current_role TEXT,
                company TEXT,
                industry TEXT,
                years_experience INTEGER,
                specializations TEXT,
                skills TEXT,
                bio TEXT,
                linkedin_url TEXT,
                is_available INTEGER,
                max_mentees INTEGER,
                active_mentee_count INTEGER,
                preferred_communication TEXT,
                category TEXT,
                degree_track TEXT,
                graduation_year INTEGER,
                csr_partner_org TEXT,
                source TEXT,
                is_verified INTEGER
            );

            CREATE TABLE IF NOT EXISTS mentorship_requests (
                id TEXT PRIMARY KEY,
                student_id TEXT NOT NULL REFERENCES users(id),
                mentor_id TEXT NOT NULL REFERENCES users(id),
                status TEXT NOT NULL,
                problem_statement TEXT NOT NULL,
                career_goal TEXT NOT NULL,
                expected_outcome TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                admin_notes TEXT,
                mentor_response TEXT
            );

            CREATE TABLE IF NOT EXISTS relationships (
                id TEXT PRIMARY KEY,
                request_id TEXT NOT NULL REFERENCES mentorship_requests(id),
                student_id TEXT NOT NULL REFERENCES users(id),
                mentor_id TEXT NOT NULL REFERENCES users(id),
                status TEXT NOT NULL,
                primary_goal TEXT,
                meeting_frequency TEXT,
                start_date TEXT NOT NULL,
                end_date TEXT,
                meeting_count INTEGER NOT NULL DEFAULT 0,
                next_meeting_due TEXT
            );

            CREATE TABLE IF NOT EXISTS meetings (
                id TEXT PRIMARY KEY,
                relationship_id TEXT NOT NULL REFERENCES relationships(id),
                meeting_number INTEGER NOT NULL,
                status TEXT NOT NULL,
                scheduled_date TEXT,
                confirmed_at TEXT,
                student_feedback_submitted INTEGER NOT NULL DEFAULT 0,
                mentor_feedback_submitted INTEGER NOT NULL DEFAULT 0,
                notes TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                relationship_id TEXT NOT NULL REFERENCES relationships(id),
                sender_id TEXT NOT NULL REFERENCES users(id),
                content TEXT NOT NULL,
                sent_at TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS session_logs (
                id TEXT PRIMARY KEY,
                meeting_id TEXT NOT NULL REFERENCES meetings(id),
                submitted_by TEXT NOT NULL,
                session_topic TEXT NOT NULL,
                notes TEXT,
                attendance_confirmed INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS progress_reports (
                id TEXT PRIMARY KEY,
                relationship_id TEXT NOT NULL REFERENCES relationships(id),
                mentor_id TEXT NOT NULL REFERENCES users(id),
                report_date TEXT NOT NULL,
                goals_achieved TEXT NOT NULL,
                areas_of_improvement TEXT NOT NULL,
                overall_progress TEXT NOT NULL,
                recommendation TEXT
            );

            CREATE TABLE IF NOT EXISTS reallotments (
                id TEXT PRIMARY KEY,
                relationship_id TEXT NOT NULL REFERENCES relationships(id),
                student_id TEXT NOT NULL REFERENCES users(id),
                reason TEXT NOT NULL,
                notes TEXT,
                status TEXT NOT NULL,
                reallotted_mentor_id TEXT,
                created_at TEXT NOT NULL
            );
            """
        )


def dumps(value) -> str:
    return json.dumps(value if value is not None else [])


def loads(value):
    if not value:
        return []
    return json.loads(value)


def one(conn, sql, params=()):
    row = conn.execute(sql, params).fetchone()
    return dict(row) if row else None


def many(conn, sql, params=()):
    return [dict(row) for row in conn.execute(sql, params).fetchall()]


def user_by_id(conn, user_id):
    return one(conn, "SELECT * FROM users WHERE id = ?", (user_id,))


def user_by_email(conn, email):
    return one(conn, "SELECT * FROM users WHERE email = ?", (email,))


def public_user(row) -> dict:
    return {
        "id": row["id"],
        "email": row["email"],
        "name": row["name"],
        "role": row["role"],
        "createdAt": row["created_at"],
    }


def student_profile(conn, user_id):
    return one(conn, "SELECT * FROM student_profiles WHERE user_id = ?", (user_id,))


def mentor_profile(conn, user_id):
    return one(conn, "SELECT * FROM mentor_profiles WHERE user_id = ?", (user_id,))


def public_student(row) -> dict:
    return {
        "id": row["id"],
        "userId": row["user_id"],
        "rollNumber": row["roll_number"] or "",
        "degree": row["degree"] or "",
        "level": row["level"] or "",
        "cgpa": row["cgpa"] or 0,
        "completedCourses": loads(row["completed_courses"]),
        "careerGoal": row["career_goal"] or "",
        "targetRoles": loads(row["target_roles"]),
        "targetIndustries": loads(row["target_industries"]),
        "skills": loads(row["skills"]),
        "bio": row["bio"] or "",
        "linkedinUrl": row["linkedin_url"],
        "githubUrl": row["github_url"],
    }


def public_mentor(row) -> dict:
    return {
        "id": row["id"],
        "userId": row["user_id"],
        "currentRole": row["current_role"] or "",
        "company": row["company"] or "",
        "industry": row["industry"] or "",
        "yearsExperience": row["years_experience"] or 0,
        "specializations": loads(row["specializations"]),
        "skills": loads(row["skills"]),
        "bio": row["bio"] or "",
        "linkedinUrl": row["linkedin_url"],
        "isAvailable": bool(row["is_available"]),
        "maxMentees": row["max_mentees"] or 1,
        "activeMenteeCount": row["active_mentee_count"] or 0,
        "preferredCommunication": row["preferred_communication"] or "async_messaging",
        "category": row["category"] or "bs_alumni",
        "degreeTrack": row["degree_track"],
        "graduationYear": row["graduation_year"],
        "csrPartnerOrg": row["csr_partner_org"],
        "source": row["source"] or "bs_alumni_portal",
        "isVerified": bool(row["is_verified"]),
    }


def public_request(conn, row) -> dict:
    student = student_profile(conn, row["student_id"])
    mentor = mentor_profile(conn, row["mentor_id"])
    student_user = user_by_id(conn, row["student_id"])
    mentor_user = user_by_id(conn, row["mentor_id"])
    payload = {
        "id": row["id"],
        "studentId": row["student_id"],
        "mentorId": row["mentor_id"],
        "status": row["status"],
        "problemStatement": row["problem_statement"],
        "careerGoal": row["career_goal"],
        "expectedOutcome": row["expected_outcome"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "adminNotes": row["admin_notes"],
        "mentorResponse": row["mentor_response"],
    }
    if student and student_user:
        payload["student"] = {**public_student(student), "user": public_user(student_user)}
    if mentor and mentor_user:
        payload["mentor"] = {**public_mentor(mentor), "user": public_user(mentor_user)}
    return payload


def public_relationship(conn, row) -> dict:
    student = student_profile(conn, row["student_id"])
    mentor = mentor_profile(conn, row["mentor_id"])
    student_user = user_by_id(conn, row["student_id"])
    mentor_user = user_by_id(conn, row["mentor_id"])
    payload = {
        "id": row["id"],
        "requestId": row["request_id"],
        "studentId": row["student_id"],
        "mentorId": row["mentor_id"],
        "status": row["status"],
        "primaryGoal": row["primary_goal"] or "",
        "meetingFrequency": row["meeting_frequency"] or "monthly",
        "startDate": row["start_date"],
        "endDate": row["end_date"],
        "meetingCount": row["meeting_count"] or 0,
        "nextMeetingDue": row["next_meeting_due"],
    }
    if student and student_user:
        payload["student"] = {**public_student(student), "user": public_user(student_user)}
    if mentor and mentor_user:
        payload["mentor"] = {**public_mentor(mentor), "user": public_user(mentor_user)}
    return payload


def public_meeting(row) -> dict:
    return {
        "id": row["id"],
        "relationshipId": row["relationship_id"],
        "meetingNumber": row["meeting_number"],
        "status": row["status"],
        "scheduledDate": row["scheduled_date"],
        "confirmedAt": row["confirmed_at"],
        "studentFeedbackSubmitted": bool(row["student_feedback_submitted"]),
        "mentorFeedbackSubmitted": bool(row["mentor_feedback_submitted"]),
        "notes": row["notes"],
        "createdAt": row["created_at"],
    }


def public_message(conn, row) -> dict:
    sender = user_by_id(conn, row["sender_id"])
    return {
        "id": row["id"],
        "relationshipId": row["relationship_id"],
        "senderId": row["sender_id"],
        "senderName": sender["name"] if sender else "",
        "content": row["content"],
        "sentAt": row["sent_at"],
        "isRead": bool(row["is_read"]),
    }
