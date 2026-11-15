"""Approved reference values (skills, interests, domains, guidance areas)."""

from datetime import datetime, timezone

from app.extensions import db


class ReferenceValue(db.Model):
    __tablename__ = "reference_values"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    category = db.Column(db.String(50), nullable=False, index=True)
    name = db.Column(db.String(150), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    sort_order = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    __table_args__ = (
        db.UniqueConstraint(
            "category",
            "name",
            name="uq_reference_values_category_name",
        ),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "category": self.category,
            "name": self.name,
            "is_active": bool(self.is_active),
            "sort_order": self.sort_order,
        }
