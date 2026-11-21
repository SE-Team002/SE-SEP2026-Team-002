"""Reference data (skills, interests, domains, guidance areas)."""

from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.models.reference import ReferenceValue

DEFAULT_REFERENCE = {
    "skill": [
        "Python",
        "Java",
        "C++",
        "JavaScript",
        "SQL",
        "Data Analysis",
        "Machine Learning",
        "Deep Learning",
        "Statistics",
        "Product Management",
        "UI/UX Design",
        "Cloud Computing",
        "DevOps",
        "Cybersecurity",
        "Business Analytics",
        "Finance",
        "Marketing",
        "Operations",
        "Communication",
        "Leadership",
    ],
    "interest": [
        "Software Engineering",
        "Data Science",
        "Artificial Intelligence",
        "Product Management",
        "Design",
        "Consulting",
        "Finance",
        "Entrepreneurship",
        "Research",
        "Public Policy",
        "Healthcare",
        "Sustainability",
    ],
    "domain": [
        "Technology",
        "Finance",
        "Healthcare",
        "Education",
        "E-commerce",
        "Consulting",
        "Manufacturing",
        "Media",
        "Public Sector",
        "Non-profit",
    ],
    "guidance_area": [
        "Career Planning",
        "Resume Review",
        "Interview Preparation",
        "Skill Development",
        "Higher Studies",
        "Entrepreneurship",
        "Industry Insights",
        "Networking",
        "Work-Life Balance",
        "Leadership",
    ],
}

VALID_CATEGORIES = tuple(DEFAULT_REFERENCE.keys())


def ensure_reference_data():
    """Seed default reference values once per category."""
    created = False
    for category, names in DEFAULT_REFERENCE.items():
        exists = ReferenceValue.query.filter_by(category=category).count()
        if exists:
            continue
        for index, name in enumerate(names):
            db.session.add(
                ReferenceValue(
                    category=category,
                    name=name,
                    sort_order=index,
                )
            )
        created = True

    if created:
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()


def list_reference(category):
    ensure_reference_data()
    return (
        ReferenceValue.query.filter_by(category=category, is_active=True)
        .order_by(ReferenceValue.sort_order.asc(), ReferenceValue.name.asc())
        .all()
    )
