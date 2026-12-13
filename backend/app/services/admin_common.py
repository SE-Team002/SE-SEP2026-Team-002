"""Shared pieces for the admin service modules."""

from app.models.session import MentorshipSession
from app.services.mentorship import mentor_brief
from app.services.profiles import user_completeness
from app.utils.validation import iso, pagination_meta

MENTOR_CATEGORIES = {"bs_alumni", "btech_alumni", "ms_alumni", "iic_csr_sponsor"}
RELATIONSHIP_STATUSES = {"pending", "active", "paused", "completed", "cancelled"}
ACCOUNT_STATUSES = {"active", "pending_approval", "suspended", "deactivated"}
USER_ROLES = {"student", "mentor", "admin"}


class AdminError(Exception):
    """A request problem the API layer turns into a JSON error response."""

    def __init__(self, message, status=400, **extra):
        super().__init__(message)
        self.message = message
        self.status = status
        self.extra = extra


def paginate_list(items, page, per_page):
    total = len(items)
    start = (page - 1) * per_page
    return items[start:start + per_page], pagination_meta(page, per_page, total)


def mentor_payload(user):
    data = mentor_brief(user)
    if data is None:
        return None
    data["onboarding"] = user_completeness(user)
    data["created_at"] = iso(user.created_at)
    return data


def session_counts(relationship_id):
    query = MentorshipSession.query.filter_by(relationship_id=relationship_id)
    # Cancelled / no-show sessions are not part of the "x of y" progress.
    total = query.filter(MentorshipSession.status.notin_(["cancelled", "no_show"])).count()
    completed = query.filter_by(status="completed").count()
    scheduled = query.filter_by(status="scheduled").count()
    return {"total": total, "completed": completed, "scheduled": scheduled}
