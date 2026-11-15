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


def ensure_student_profile(user):
    if user.student_profile is not None:
        return user.student_profile

    profile = StudentProfile(
        user_id=user.id,
        cohort="Sept-2026",
        academic_level="Diploma",
        program="BS in Data Science & Applications",
        skills=["Python", "SQL", "Data Analysis"],
        career_interests=["Data Science", "Artificial Intelligence"],
        target_roles=["Data Analyst", "ML Engineer"],
        target_industries=["Technology", "Finance"],
        preferred_domains=["Technology"],
        mentoring_needs="Guidance on career planning and portfolio building.",
        has_active_mentor=False,
    )
    db.session.add(profile)
    return profile


def ensure_mentor_profile(user, index=1):
    if user.mentor_profile is not None:
        return user.mentor_profile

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

        student1 = users["student@mentorlink.local"]
        student2 = users["student2@mentorlink.local"]
        mentor1 = users["mentor@mentorlink.local"]
        mentor2 = users["mentor2@mentorlink.local"]

        ensure_student_profile(student1)
        student2_profile = ensure_student_profile(student2)
        ensure_mentor_profile(mentor1, index=1)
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

            past = MentorshipSession(
                relationship_id=active.id,
                created_by=mentor2.id,
                topic="Introductory call",
                notes="Discussed goals and expectations.",
                scheduled_at=datetime.now(timezone.utc) - timedelta(days=3),
                duration_minutes=30,
                status="completed",
                mentor_confirmed=True,
                student_confirmed=True,
                mentor_confirmed_at=datetime.now(timezone.utc) - timedelta(days=3),
                student_confirmed_at=datetime.now(timezone.utc) - timedelta(days=3),
                completed_at=datetime.now(timezone.utc) - timedelta(days=3),
            )
            upcoming = MentorshipSession(
                relationship_id=active.id,
                created_by=student2.id,
                topic="Resume review",
                notes="Bring the latest resume draft.",
                scheduled_at=datetime.now(timezone.utc) + timedelta(days=2),
                duration_minutes=45,
                status="scheduled",
            )
            db.session.add_all([past, upcoming])

            db.session.add_all(
                [
                    Message(
                        relationship_id=active.id,
                        sender_id=student2.id,
                        body="Hi! Looking forward to our next session.",
                    ),
                    Message(
                        relationship_id=active.id,
                        sender_id=mentor2.id,
                        body="Same here. Please share your resume before we meet.",
                    ),
                    ProgressUpdate(
                        relationship_id=active.id,
                        created_by=mentor2.id,
                        goal_title="Prepare a data portfolio",
                        milestone="First project published",
                        notes="Student completed the first analysis project.",
                        progress_percent=40,
                        task_completed=False,
                    ),
                ]
            )
            print("created: active mentorship with sessions, messages and progress")
        else:
            print("reused : active mentorship")

        db.session.commit()

        print("\nDemo accounts (password: %s)" % DEMO_PASSWORD)
        for entry in ACCOUNTS:
            print(f"  {entry['role']:8s} {entry['email']}")

        print("\nPending relationship id:", pending.id)
        print("Active relationship id :", active.id)
        print("\nStart the API with: python run.py")


if __name__ == "__main__":
    main()
