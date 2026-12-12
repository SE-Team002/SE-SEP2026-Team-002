"""
Student Profile Model.
Stores student goals, skill interests, and cohort details for the 1:1 blind allotment.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from app.extensions import db


class StudentProfile(db.Model):
    __tablename__ = 'student_profiles'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False)
    
    cohort = db.Column(db.String(50))           # e.g. 'Sept-2026'
    academic_level = db.Column(db.String(50))   # e.g. 'Foundation', 'Diploma'
    program = db.Column(db.String(100), default='BS in Data Science & Applications')

    skills = db.Column(db.JSON, default=list)
    career_interests = db.Column(db.JSON, default=list)
    target_roles = db.Column(db.JSON, default=list)
    target_industries = db.Column(db.JSON, default=list)
    preferred_domains = db.Column(db.JSON, default=list)
    preferred_slots = db.Column(db.JSON, default=list)
    mentoring_needs = db.Column(db.Text)
    # Where the student is today, e.g. 'Support engineer at Acme' or 'Full-time student'.
    current_position = db.Column(db.String(150))
    resume_url = db.Column(db.String(500))
    cgpa = db.Column(db.Numeric(4, 2))          # 0-10 scale
    bio = db.Column(db.Text)
    linkedin_url = db.Column(db.String(300))
    github_url = db.Column(db.String(300))
    
    has_active_mentor = db.Column(db.Boolean, default=False)
    seeking_mentor = db.Column(db.Boolean, default=True, nullable=False)
    embedding = db.Column(db.JSON, nullable=True)
    profile_updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id': str(self.id),
            'user_id': str(self.user_id),
            'cohort': self.cohort,
            'academic_level': self.academic_level,
            'program': self.program,
            'skills': self.skills or [],
            'career_interests': self.career_interests or [],
            'target_roles': self.target_roles or [],
            'target_industries': self.target_industries or [],
            'preferred_domains': self.preferred_domains or [],
            'preferred_slots': self.preferred_slots or [],
            'mentoring_needs': self.mentoring_needs,
            'current_position': self.current_position,
            'resume_url': self.resume_url,
            'cgpa': float(self.cgpa) if self.cgpa is not None else None,
            'bio': self.bio,
            'linkedin_url': self.linkedin_url,
            'github_url': self.github_url,
            'has_active_mentor': self.has_active_mentor,
            'seeking_mentor': True if self.seeking_mentor is None else bool(self.seeking_mentor),
            'profile_updated_at': (
                self.profile_updated_at.isoformat()
                if self.profile_updated_at else None
            ),
        }

