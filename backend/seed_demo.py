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
from app.models.relationship import MentorshipRelationship, MentorshipRequest
from app.models.session import MentorshipSession
from app.models.student import StudentProfile
from app.models.user import User
from app.services.reference import ensure_reference_data

DEMO_PASSWORD = "DemoPass123"
# Must stay within the 1-4 range the API enforces for max_mentees.
DEMO_MENTOR_CAPACITY = 4

ADMIN = {
    "email": "admin@mentorlink.local",
    "display_name": "Platform Admin",
    "role": "admin",
}

STUDENTS = [
    {
        "email": "aditi.rao@mentorlink.local",
        "display_name": "Aditi Rao",
        "role": "student",
        "profile": {
            "academic_level": "Diploma",
            "skills": ["Python", "SQL", "Data Analysis"],
            "career_interests": ["Data Science", "Artificial Intelligence"],
            "target_roles": ["Data Analyst", "ML Engineer"],
            "target_industries": ["Technology", "Finance"],
            "preferred_domains": ["Technology"],
            "preferred_slots": ["Weekday evenings"],
            "mentoring_needs": "Guidance on career planning and portfolio building.",
        },
    },
    {
        "email": "karan.malhotra@mentorlink.local",
        "display_name": "Karan Malhotra",
        "role": "student",
        "profile": {
            "academic_level": "Diploma",
            "skills": ["Python", "Statistics", "Data Visualization"],
            "career_interests": ["Data Science", "Product Analytics"],
            "target_roles": ["Data Analyst"],
            "target_industries": ["Technology"],
            "preferred_domains": ["Data Science"],
            "preferred_slots": ["Weekends"],
            "mentoring_needs": "Help turning coursework into an analytics portfolio.",
        },
    },
    {
        "email": "aarav.sharma@mentorlink.local",
        "display_name": "Aarav Sharma",
        "role": "student",
        "profile": {
            "academic_level": "Foundation",
            "skills": ["React", "TypeScript", "CSS"],
            "career_interests": ["Web Development", "UI/UX"],
            "target_roles": ["Frontend Developer"],
            "target_industries": ["Technology", "Media"],
            "preferred_domains": ["Web Development"],
            "preferred_slots": ["Weekday evenings"],
            "mentoring_needs": "Build a strong React portfolio and prepare for frontend interviews.",
        },
    },
    {
        "email": "diya.patel@mentorlink.local",
        "display_name": "Diya Patel",
        "role": "student",
        "profile": {
            "academic_level": "Diploma",
            "skills": ["SQL", "Excel", "Power BI"],
            "career_interests": ["Business Analytics", "Consulting"],
            "target_roles": ["Business Analyst"],
            "target_industries": ["Finance", "Consulting"],
            "preferred_domains": ["Analytics"],
            "preferred_slots": ["Weekends"],
            "mentoring_needs": "Practice case studies and dashboard storytelling.",
        },
    },
    {
        "email": "rohan.mehta@mentorlink.local",
        "display_name": "Rohan Mehta",
        "role": "student",
        "profile": {
            "academic_level": "Degree",
            "skills": ["Python", "Pandas", "Machine Learning"],
            "career_interests": ["Machine Learning", "AI Research"],
            "target_roles": ["ML Engineer"],
            "target_industries": ["Technology", "Research"],
            "preferred_domains": ["Artificial Intelligence"],
            "preferred_slots": ["Weekday nights"],
            "mentoring_needs": "Design an end-to-end ML project and understand deployment.",
        },
    },
    {
        "email": "ananya.nair@mentorlink.local",
        "display_name": "Ananya Nair",
        "role": "student",
        "profile": {
            "academic_level": "Diploma",
            "skills": ["Java", "Spring Boot", "SQL"],
            "career_interests": ["Backend Engineering", "System Design"],
            "target_roles": ["Backend Developer"],
            "target_industries": ["Technology", "Fintech"],
            "preferred_domains": ["Backend"],
            "preferred_slots": ["Weekday evenings"],
            "mentoring_needs": "Learn API design, testing and cloud deployment.",
        },
    },
    {
        "email": "kabir.singh@mentorlink.local",
        "display_name": "Kabir Singh",
        "role": "student",
        "profile": {
            "academic_level": "Degree",
            "skills": ["Python", "NLP", "Deep Learning"],
            "career_interests": ["Natural Language Processing", "Generative AI"],
            "target_roles": ["NLP Engineer"],
            "target_industries": ["Technology", "Research"],
            "preferred_domains": ["Artificial Intelligence"],
            "preferred_slots": ["Weekends"],
            "mentoring_needs": "Move from tutorials to a publishable NLP project.",
        },
    },
    {
        "email": "meera.iyer@mentorlink.local",
        "display_name": "Meera Iyer",
        "role": "student",
        "profile": {
            "academic_level": "Degree",
            "skills": ["R", "Statistics", "Data Visualization"],
            "career_interests": ["Data Science", "Public Policy"],
            "target_roles": ["Data Scientist"],
            "target_industries": ["Government", "Technology"],
            "preferred_domains": ["Data Science"],
            "preferred_slots": ["Weekday evenings"],
            "mentoring_needs": "Strengthen statistics and communicate insights clearly.",
        },
    },
    {
        "email": "arjun.reddy@mentorlink.local",
        "display_name": "Arjun Reddy",
        "role": "student",
        "profile": {
            "academic_level": "Diploma",
            "skills": ["Docker", "Kubernetes", "AWS"],
            "career_interests": ["Cloud Computing", "DevOps"],
            "target_roles": ["DevOps Engineer"],
            "target_industries": ["Technology", "SaaS"],
            "preferred_domains": ["Cloud"],
            "preferred_slots": ["Weekday nights"],
            "mentoring_needs": "Prepare for cloud certifications and production operations.",
        },
    },
]

MENTORS = [
    {
        "email": "vikram.shah@mentorlink.local",
        "display_name": "Vikram Shah",
        "role": "mentor",
        "profile": {
            "category": "bs_alumni",
            "degree_track": "Data Science",
            "graduation_year": 2023,
            "current_role": "Data Scientist",
            "company": "Acme Corp",
            "industry": "Technology",
            "years_experience": 3,
            "skills": ["Python", "Machine Learning", "Career Planning"],
            "specializations": ["Career Planning", "Interview Preparation"],
            "availability": {"days": ["Monday", "Wednesday"], "time_slots": ["18:00-19:00"]},
            "bio": "Data scientist helping students break into analytics.",
        },
    },
    {
        "email": "ishaan.gupta@mentorlink.local",
        "display_name": "Ishaan Gupta",
        "role": "mentor",
        "profile": {
            "category": "ms_alumni",
            "degree_track": "Machine Learning",
            "graduation_year": 2021,
            "current_role": "ML Engineer",
            "company": "Beta Labs",
            "industry": "Technology",
            "years_experience": 5,
            "skills": ["Python", "Deep Learning", "MLOps"],
            "specializations": ["Model Deployment", "Research"],
            "availability": {"days": ["Tuesday", "Thursday"], "time_slots": ["19:00-20:00"]},
            "bio": "ML engineer focused on production models and research.",
        },
    },
    {
        "email": "neha.verma@mentorlink.local",
        "display_name": "Neha Verma",
        "role": "mentor",
        "profile": {
            "category": "btech_alumni",
            "degree_track": "Computer Science",
            "graduation_year": 2022,
            "current_role": "Frontend Engineer",
            "company": "PixelWorks",
            "industry": "Technology",
            "years_experience": 4,
            "skills": ["React", "TypeScript", "UI/UX"],
            "specializations": ["Design Systems", "Frontend Interviews"],
            "availability": {"days": ["Monday", "Friday"], "time_slots": ["17:00-18:00"]},
            "bio": "Frontend engineer who loves clean interfaces and mentoring.",
        },
    },
    {
        "email": "sanjay.rao@mentorlink.local",
        "display_name": "Sanjay Rao",
        "role": "mentor",
        "profile": {
            "category": "bs_alumni",
            "degree_track": "Data Science",
            "graduation_year": 2020,
            "current_role": "Analytics Lead",
            "company": "FinEdge",
            "industry": "Finance",
            "years_experience": 6,
            "skills": ["SQL", "Power BI", "Data Analysis"],
            "specializations": ["Business Analytics", "Dashboarding"],
            "availability": {"days": ["Wednesday", "Saturday"], "time_slots": ["10:00-11:00"]},
            "bio": "Analytics lead with a focus on business impact.",
        },
    },
    {
        "email": "priya.menon@mentorlink.local",
        "display_name": "Priya Menon",
        "role": "mentor",
        "profile": {
            "category": "ms_alumni",
            "degree_track": "Software Engineering",
            "graduation_year": 2019,
            "current_role": "Backend Engineer",
            "company": "CloudNova",
            "industry": "Technology",
            "years_experience": 7,
            "skills": ["Java", "Spring Boot", "AWS", "System Design"],
            "specializations": ["Cloud Architecture", "Backend Interviews"],
            "availability": {"days": ["Tuesday", "Thursday"], "time_slots": ["18:00-19:00"]},
            "bio": "Backend and cloud engineer who enjoys system design coaching.",
        },
    },
]

# Student -> mentor pairs that should already be active when the demo starts.
ACTIVE_PAIRS = [
    ("aarav.sharma@mentorlink.local", "neha.verma@mentorlink.local", "Frontend fundamentals and portfolio"),
    ("diya.patel@mentorlink.local", "sanjay.rao@mentorlink.local", "Analytics case study review"),
    ("rohan.mehta@mentorlink.local", "ishaan.gupta@mentorlink.local", "ML project architecture"),
    ("ananya.nair@mentorlink.local", "priya.menon@mentorlink.local", "Backend API and deployment plan"),
    ("meera.iyer@mentorlink.local", "vikram.shah@mentorlink.local", "Data storytelling and statistics"),
]

# Open requests waiting in a mentor's inbox.
REQUEST_SEEDS = [
    {
        "student": "kabir.singh@mentorlink.local",
        "mentor": "ishaan.gupta@mentorlink.local",
        "summary": "I want to move from NLP tutorials to a real project.",
        "topics": ["NLP", "Transformers"],
        "skills": ["Python", "NLP"],
        "career_goal": "Become an NLP Engineer",
        "outcome": "A deployed NLP project and a clear learning plan.",
    },
    {
        "student": "arjun.reddy@mentorlink.local",
        "mentor": "priya.menon@mentorlink.local",
        "summary": "I need guidance on cloud certifications and DevOps practices.",
        "topics": ["AWS", "Kubernetes"],
        "skills": ["Docker", "Kubernetes", "AWS"],
        "career_goal": "Become a DevOps Engineer",
        "outcome": "A certification roadmap and hands-on project ideas.",
    },
]

# Older demo databases used numbered emails (student3@..., mentor3@...). Map them
# to the new name-based emails so re-running the seed renames in place instead of
# creating duplicates.
LEGACY_EMAILS = {
    "aditi.rao@mentorlink.local": "student@mentorlink.local",
    "karan.malhotra@mentorlink.local": "student2@mentorlink.local",
    "aarav.sharma@mentorlink.local": "student3@mentorlink.local",
    "diya.patel@mentorlink.local": "student4@mentorlink.local",
    "rohan.mehta@mentorlink.local": "student5@mentorlink.local",
    "ananya.nair@mentorlink.local": "student6@mentorlink.local",
    "kabir.singh@mentorlink.local": "student7@mentorlink.local",
    "meera.iyer@mentorlink.local": "student8@mentorlink.local",
    "arjun.reddy@mentorlink.local": "student9@mentorlink.local",
    "vikram.shah@mentorlink.local": "mentor@mentorlink.local",
    "ishaan.gupta@mentorlink.local": "mentor2@mentorlink.local",
    "neha.verma@mentorlink.local": "mentor3@mentorlink.local",
    "sanjay.rao@mentorlink.local": "mentor4@mentorlink.local",
    "priya.menon@mentorlink.local": "mentor5@mentorlink.local",
}


def get_or_create_user(entry):
    user = User.query.filter_by(email=entry["email"]).first()
    if user is not None:
        return user, "reused"

    legacy_email = LEGACY_EMAILS.get(entry["email"])
    if legacy_email:
        user = User.query.filter_by(email=legacy_email).first()
        if user is not None:
            user.email = entry["email"]
            user.display_name = entry["display_name"]
            return user, "renamed"

    user = User(
        email=entry["email"],
        password_hash=generate_password_hash(DEMO_PASSWORD),
        display_name=entry["display_name"],
        role=entry["role"],
        account_status="active",
    )
    db.session.add(user)
    db.session.flush()
    return user, "created"


def ensure_student_profile(user, data=None):
    if user.student_profile is not None:
        return user.student_profile

    data = data or {}
    profile = StudentProfile(
        user_id=user.id,
        cohort=data.get("cohort", "Sept-2026"),
        academic_level=data.get("academic_level", "Diploma"),
        program=data.get("program", "BS in Data Science & Applications"),
        skills=data.get("skills", ["Python", "SQL", "Data Analysis"]),
        career_interests=data.get("career_interests", ["Data Science"]),
        target_roles=data.get("target_roles", ["Data Analyst"]),
        target_industries=data.get("target_industries", ["Technology"]),
        preferred_domains=data.get("preferred_domains", ["Technology"]),
        preferred_slots=data.get("preferred_slots", ["Weekday evenings"]),
        mentoring_needs=data.get("mentoring_needs", "Guidance on career planning."),
        has_active_mentor=False,
        seeking_mentor=True,
    )
    db.session.add(profile)
    return profile


def ensure_mentor_profile(user, data=None):
    if user.mentor_profile is not None:
        return user.mentor_profile

    data = data or {}
    profile = MentorProfile(
        user_id=user.id,
        category=data.get("category", "bs_alumni"),
        degree_track=data.get("degree_track", "Data Science"),
        graduation_year=data.get("graduation_year", 2023),
        current_role=data.get("current_role", "Data Scientist"),
        company=data.get("company", "Acme Corp"),
        industry=data.get("industry", "Technology"),
        years_experience=data.get("years_experience", 3),
        skills=data.get("skills", ["Python", "Machine Learning"]),
        specializations=data.get("specializations", ["Career Planning"]),
        availability=data.get("availability", {"days": ["Monday"], "time_slots": ["18:00-19:00"]}),
        bio=data.get("bio", "Demo mentor profile for local development."),
        is_available=True,
        max_mentees=data.get("max_mentees", DEMO_MENTOR_CAPACITY),
        preferred_communication="async_messaging",
        is_verified=True,
    )
    db.session.add(profile)
    return profile


def ensure_active_relationship(student, mentor, topic):
    relationship = (
        MentorshipRelationship.query
        .filter_by(student_id=student.id, status="active")
        .first()
    )
    if relationship is not None:
        return relationship, False

    relationship = MentorshipRelationship(
        student_id=student.id,
        mentor_id=mentor.id,
        status="active",
    )
    db.session.add(relationship)
    db.session.flush()

    now = datetime.now(timezone.utc)
    db.session.add_all(
        [
            MentorshipSession(
                relationship_id=relationship.id,
                created_by=mentor.id,
                topic=topic,
                notes="Introductory session covering goals and expectations.",
                scheduled_at=now - timedelta(days=7),
                duration_minutes=45,
                status="completed",
                mentor_confirmed=True,
                student_confirmed=True,
                mentor_confirmed_at=now - timedelta(days=7),
                student_confirmed_at=now - timedelta(days=7),
                completed_at=now - timedelta(days=7),
            ),
            MentorshipSession(
                relationship_id=relationship.id,
                created_by=mentor.id,
                topic="Follow-up: progress and next steps",
                notes="Review progress and agree the next milestone.",
                scheduled_at=now + timedelta(days=3),
                duration_minutes=45,
                status="scheduled",
            ),
            ProgressUpdate(
                relationship_id=relationship.id,
                created_by=mentor.id,
                goal_title="Build a focused practice plan",
                milestone="First milestone agreed",
                notes="Student shared goals and started working on the first milestone.",
                progress_percent=30,
                task_completed=False,
            ),
        ]
    )
    return relationship, True


def ensure_request(entry, users):
    student = users[entry["student"]]
    mentor = users[entry["mentor"]]
    existing = (
        MentorshipRequest.query
        .filter_by(student_id=student.id, mentor_id=mentor.id, status="submitted")
        .first()
    )
    if existing is not None:
        return existing, False

    item = MentorshipRequest(
        student_id=student.id,
        mentor_id=mentor.id,
        request_summary=entry["summary"],
        requested_topics=entry["topics"],
        requested_skills=entry["skills"],
        career_goal=entry["career_goal"],
        expected_outcome=entry["outcome"],
        status="submitted",
    )
    db.session.add(item)
    return item, True


def main():
    app = create_app()

    with app.app_context():
        upgrade()
        ensure_reference_data()

        users = {}
        admin, admin_status = get_or_create_user(ADMIN)
        users[ADMIN["email"]] = admin
        print(f"{admin_status:7s}: {ADMIN['email']} (admin)")

        for seed in STUDENTS + MENTORS:
            user, status = get_or_create_user(seed)
            users[seed["email"]] = user
            print(f"{status:7s}: {seed['email']} ({seed['role']})")

        for seed in STUDENTS:
            ensure_student_profile(users[seed["email"]], seed.get("profile"))
        for seed in MENTORS:
            ensure_mentor_profile(users[seed["email"]], seed.get("profile"))
        db.session.flush()
        # Newly added profiles are not yet attached to the cached User relationship;
        # expire so later lookups (counts, flags) see them.
        db.session.expire_all()

        # Give every demo mentor the same capacity (also fixes older seeds that used 5).
        for seed in MENTORS:
            profile = users[seed["email"]].mentor_profile
            if profile is not None and (profile.max_mentees or 0) != DEMO_MENTOR_CAPACITY:
                profile.max_mentees = DEMO_MENTOR_CAPACITY

        student1 = users["aditi.rao@mentorlink.local"]
        student2 = users["karan.malhotra@mentorlink.local"]
        mentor1 = users["vikram.shah@mentorlink.local"]
        mentor2 = users["ishaan.gupta@mentorlink.local"]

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
            mentor2.mentor_profile.active_mentee_count = 1
            student2.student_profile.has_active_mentor = True
            student2.student_profile.seeking_mentor = False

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

        # Additional active mentorships so every mentor has mentees to show.
        for student_email, mentor_email, topic in ACTIVE_PAIRS:
            _, created = ensure_active_relationship(
                users[student_email], users[mentor_email], topic
            )
            if created:
                print(f"created: active mentorship {student_email} -> {mentor_email}")

        # Open requests so mentor inboxes are not empty.
        for entry in REQUEST_SEEDS:
            _, created = ensure_request(entry, users)
            if created:
                print(f"created: open request {entry['student']} -> {entry['mentor']}")

        db.session.flush()

        # Recompute derived counts/flags so the seed stays correct if re-run.
        db.session.expire_all()
        for seed in MENTORS:
            mentor = users[seed["email"]]
            profile = mentor.mentor_profile
            if profile is not None:
                profile.active_mentee_count = MentorshipRelationship.query.filter_by(
                    mentor_id=mentor.id, status="active"
                ).count()
        for seed in STUDENTS:
            student = users[seed["email"]]
            profile = student.student_profile
            if profile is not None:
                has_active = (
                    MentorshipRelationship.query.filter_by(
                        student_id=student.id, status="active"
                    ).first()
                    is not None
                )
                profile.has_active_mentor = has_active
                profile.seeking_mentor = not has_active

        db.session.commit()

        print("\nDemo accounts (password: %s)" % DEMO_PASSWORD)
        print("\nStudents:")
        for seed in STUDENTS:
            print(f"  {seed['email']}")
        print("\nMentors:")
        for seed in MENTORS:
            print(f"  {seed['email']}")
        print("\nAdmin:")
        print(f"  {ADMIN['email']}")

        print("\nPending relationship id:", pending.id)
        print("Active relationship id  :", active.id)
        print("\nStart the API with: python run.py")


if __name__ == "__main__":
    main()
