"""
Mentor Profile Model.
Stores mentor categories, expertise, industry background, and 1:1 capacity limits.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from app.extensions import db
from app.utils.validation import extract_available_slots


class MentorProfile(db.Model):
    __tablename__ = 'mentor_profiles'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False)
    
    category = db.Column(
        db.Enum('bs_alumni', 'btech_alumni', 'ms_alumni', 'iic_csr_sponsor', name='mentor_category_enum'),
        nullable=False,
        default='bs_alumni'
    )
    degree_track = db.Column(db.String(150))
    graduation_year = db.Column(db.Integer)
    csr_partner_org = db.Column(db.String(255))
    
    current_role = db.Column(db.String(150), nullable=False)
    company = db.Column(db.String(150), nullable=False)
    industry = db.Column(db.String(100), nullable=False)
    years_experience = db.Column(db.Integer, default=0)
    
    skills = db.Column(db.JSON, default=list)  # Stored as JSON for SQLite & PostgreSQL compatibility
    specializations = db.Column(db.JSON, default=list)
    availability = db.Column(db.JSON, default=dict)
    bio = db.Column(db.Text)
    linkedin_url = db.Column(db.String(255))
    
    # 1:1 Mentorship invariants
    is_available = db.Column(db.Boolean, default=True)
    max_mentees = db.Column(db.Integer, default=1)
    active_mentee_count = db.Column(db.Integer, default=0)
    preferred_communication = db.Column(db.String(50), default='async_messaging')
    # Self-registered mentors start unverified (hidden from students) until an
    # admin checks the profile; admin-onboarded and seeded mentors pass True.
    is_verified = db.Column(db.Boolean, default=False)
    embedding = db.Column(db.JSON, nullable=True)
    
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id': str(self.id),
            'user_id': str(self.user_id),
            'category': self.category,
            'degree_track': self.degree_track,
            'graduation_year': self.graduation_year,
            'current_role': self.current_role,
            'company': self.company,
            'industry': self.industry,
            'years_experience': self.years_experience,
            'skills': self.skills or [],
            'specializations': self.specializations or [],
            'availability': self.availability or {},
            'available_slots': extract_available_slots(self.availability or {}),
            'bio': self.bio,
            'linkedin_url': self.linkedin_url,
            'is_available': bool(self.is_available),
            'is_verified': bool(self.is_verified),
            'active_mentee_count': self.active_mentee_count,
            'max_mentees': self.max_mentees,
            'preferred_communication': self.preferred_communication,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

