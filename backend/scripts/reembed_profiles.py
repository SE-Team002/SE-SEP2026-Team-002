"""
Recompute stored profile embeddings with the real model.

Run after installing the model, or once after upgrading from a version that
could store fallback vectors:

    python scripts/reembed_profiles.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import create_app  # noqa: E402
from app.extensions import db  # noqa: E402
from app.models.mentor import MentorProfile  # noqa: E402
from app.models.student import StudentProfile  # noqa: E402
from app.services.embeddings import (  # noqa: E402
    _load_model_sync,
    build_mentor_profile_text,
    build_student_profile_text,
    compute_embedding,
)


def main():
    app = create_app()
    with app.app_context():
        if _load_model_sync() is None:
            print("Embedding model could not be loaded; nothing changed.")
            return 1

        updated = 0
        for profile in StudentProfile.query.all():
            profile.embedding = compute_embedding(build_student_profile_text(profile), require_model=True)
            updated += 1
        for profile in MentorProfile.query.all():
            profile.embedding = compute_embedding(build_mentor_profile_text(profile), require_model=True)
            updated += 1
        db.session.commit()
        print(f"Re-embedded {updated} profiles.")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
