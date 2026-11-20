"""Seed a small demo dataset for local development and frontend integration.

Run from the backend directory:

    python seed_demo.py

The script is idempotent: existing accounts are reused instead of duplicated.
"""

from datetime import datetime, timedelta, timezone

from flask_migrate import upgrade
from werkzeug.security import generate_password_hash

from app import create_app
from app.extensions import db
from app.models.mentor import MentorProfile
from app.models.message import Message
from app.models.progress import ProgressUpdate
from app.models.relationship import MentorshipRelationship
from app.models.session import MentorshipSession
from app.models.student import StudentProfile
from app.models.user import User
from app.services.reference import ensure_reference_data

DEMO_PASSWORD = "DemoPass123"

ACCOUNTS = [
    {
        "email": "admin@mentorlink.local",
        "display_name": "Platform Admin",
        "role": "admin",
    },
    {
        "email": "23f1001623@ds.study.iitm.ac.in",
        "display_name": "Aman Sagar",
        "role": "student",
    },
    {
        "email": "22f2000005@es.study.iitm.ac.in",
        "display_name": "Priya Nair",
        "role": "student",
    },
    {
        "email": "student@mentorlink.local",
        "display_name": "Demo Student",
        "role": "student",
    },
    {
        "email": "student2@mentorlink.local",
        "display_name": "Second Student",
        "role": "student",
    },
    {
        "email": "mentor@mentorlink.local",
        "display_name": "Demo Mentor",
        "role": "mentor",
    },
    {
        "email": "mentor2@mentorlink.local",
        "display_name": "Second Mentor",
        "role": "mentor",
    },
]


def get_or_create_user(entry):
    user = User.query.filter_by(email=entry["email"]).first()
    if user is not None:
        return user, False

    user = User(
        email=entry["email"],
        password_hash=generate_password_hash(DEMO_PASSWORD),
        display_name=entry["display_name"],
        role=entry["role"],
        account_status="active",
    )
    db.session.add(user)
    db.session.flush()
    return user, True


def ensure_student_profile(user, program="BS in Data Science & Applications"):
    profile = StudentProfile.query.filter_by(user_id=user.id).first()
    if profile is not None:
        return profile

    profile = StudentProfile(
        user_id=user.id,
        cohort="Sept-2026",
        academic_level="Diploma",
        program=program,
        skills=["Python", "SQL", "Data Analysis"],
        career_interests=["Data Science", "Artificial Intelligence"],
        target_roles=["Data Analyst", "ML Engineer"],
        target_industries=["Technology", "Finance"],
        preferred_domains=["Technology"],
        mentoring_needs="Guidance on career planning and portfolio building.",
        has_active_mentor=False,
    )
    db.session.add(profile)
    db.session.flush()
    return profile


def ensure_mentor_profile(user, index=1):
    profile = MentorProfile.query.filter_by(user_id=user.id).first()
    if profile is not None:
        return profile

    profile = MentorProfile(
        user_id=user.id,
        category="bs_alumni" if index == 1 else "ms_alumni",
        degree_track="Data Science",
        graduation_year=2023 if index == 1 else 2021,
        current_role="Data Scientist" if index == 1 else "ML Engineer",
        company="Acme Corp" if index == 1 else "Beta Labs",
        industry="Technology",
        years_experience=3 if index == 1 else 5,
        skills=["Python", "Machine Learning", "Career Planning"],
        specializations=["Career Planning", "Interview Preparation"],
        availability={
            "days": ["Monday", "Wednesday"],
            "time_slots": ["18:00-19:00"],
        },
        bio="Demo mentor profile for local development.",
        is_available=True,
        max_mentees=1,
        preferred_communication="async_messaging",
        is_verified=True,
    )
    db.session.add(profile)
    db.session.flush()
    return profile


def main():
    app = create_app()

    with app.app_context():
        upgrade()
        ensure_reference_data()

        users = {}
        for entry in ACCOUNTS:
            user, created = get_or_create_user(entry)
            users[entry["email"]] = user
            print(f"{'created' if created else 'reused '}: {entry['email']} ({entry['role']})")

        # Ensure profiles for all students
        if "23f1001623@ds.study.iitm.ac.in" in users:
            ensure_student_profile(users["23f1001623@ds.study.iitm.ac.in"], program="BS in Data Science & Applications")
        if "22f2000005@es.study.iitm.ac.in" in users:
            ensure_student_profile(users["22f2000005@es.study.iitm.ac.in"], program="BS in Electronic Systems")
        if "student@mentorlink.local" in users:
            ensure_student_profile(users["student@mentorlink.local"])
        if "student2@mentorlink.local" in users:
            ensure_student_profile(users["student2@mentorlink.local"])

        student1 = users.get("23f1001623@ds.study.iitm.ac.in") or users["student@mentorlink.local"]
        student2 = users.get("22f2000005@es.study.iitm.ac.in") or users["student2@mentorlink.local"]
        mentor1 = users["mentor@mentorlink.local"]
        mentor2 = users["mentor2@mentorlink.local"]

        student1_profile = ensure_student_profile(student1)
        student2_profile = ensure_student_profile(student2)
        mentor1_profile = ensure_mentor_profile(mentor1, index=1)
        mentor2_profile = ensure_mentor_profile(mentor2, index=2)
        db.session.flush()

        # Pending allotment for the mentor to accept in the UI.
        pending = (
            MentorshipRelationship.query
            .filter_by(student_id=student1.id, mentor_id=mentor1.id)
            .first()
        )
        if pending is None:
            pending = MentorshipRelationship(
                student_id=student1.id,
                mentor_id=mentor1.id,
                status="pending",
            )
            db.session.add(pending)
            print("created: pending allotment (student -> mentor)")
        else:
            print("reused : pending/allotment relationship")

        # Active mentorship with history for the dashboard.
        active = (
            MentorshipRelationship.query
            .filter_by(student_id=student2.id, mentor_id=mentor2.id)
            .first()
        )
        if active is None:
            active = MentorshipRelationship(
                student_id=student2.id,
                mentor_id=mentor2.id,
                status="active",
            )
            db.session.add(active)
            db.session.flush()
            mentor2_profile.active_mentee_count = 1
            student2_profile.has_active_mentor = True

            now = datetime.now(timezone.utc)
            s1 = MentorshipSession(
                relationship_id=active.id,
                created_by=mentor2.id,
                topic="Course selection and internship guidance",
                scheduled_at=now - timedelta(days=7),
                duration_minutes=45,
                status="completed",
                mentor_confirmed=True,
                student_confirmed=True,
                notes="Discussed course selection and internship applications.",
            )
            s2 = MentorshipSession(
                relationship_id=active.id,
                created_by=mentor2.id,
                topic="Technical Interview Prep & System Design",
                scheduled_at=now + timedelta(days=3),
                duration_minutes=45,
                status="scheduled",
            )
            db.session.add_all([s1, s2])

            m1 = Message(
                relationship_id=active.id,
                sender_id=student2.id,
                body="Hi! Looking forward to our next session.",
            )
            m2 = Message(
                relationship_id=active.id,
                sender_id=mentor2.id,
                body="Same here! Please review the assignment beforehand.",
            )
            db.session.add_all([m1, m2])

            p1 = ProgressUpdate(
                relationship_id=active.id,
                created_by=mentor2.id,
                goal_title="Python Data Structures & Projects",
                milestone="Module 1 Completion",
                notes="Student has completed the basic data structures module.",
                progress_percent=40,
                task_completed=True,
            )
            db.session.add(p1)
            print("created: active mentorship with sessions, messages, and progress")
        else:
            print("reused : active mentorship relationship")

        db.session.commit()
        print("Seed completed successfully.")


if __name__ == "__main__":
    main()
