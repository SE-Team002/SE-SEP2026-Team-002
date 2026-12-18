"""
Administration, reporting and CSV export endpoints.

Routes only parse the request and shape the response; the work happens in
app/services/admin_users.py, admin_connections.py and admin_reports.py.
"""

from functools import wraps

from flask import Response, request

from app.api import api_bp
from app.extensions import limiter
from app.services import admin_connections, admin_reports, admin_users, report_packs
from app.services.admin_common import AdminError
from app.services.matching import run_batch_allotment
from app.utils.auth import current_user, roles_required
from app.utils.responses import error, success
from app.utils.validation import get_pagination, json_body, parse_datetime, parse_uuid


def admin_route(fn):
    """Require the admin role and turn AdminError into a JSON error response."""

    @wraps(fn)
    @roles_required("admin")
    def wrapper(*args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except AdminError as exc:
            return error(exc.message, exc.status, **exc.extra)

    return wrapper


def _arg(name, default=""):
    return (request.args.get(name) or default).strip()


def _arg_lower(name, default=""):
    return _arg(name, default).lower()


def _require_json():
    data = json_body()
    if data is None:
        raise AdminError("A valid JSON request body is required.")
    return data


def _date_range():
    try:
        return parse_datetime(request.args.get("from")), parse_datetime(request.args.get("to"))
    except (TypeError, ValueError):
        raise AdminError("from/to must be valid ISO-8601 datetimes.") from None


# ----------------------------------------------------------
# Dashboard
# ----------------------------------------------------------

@api_bp.route("/admin/dashboard/statistics", methods=["GET"])
@admin_route
def dashboard_statistics():
    return success(data=admin_reports.dashboard_statistics())


@api_bp.route("/admin/dashboard/activity", methods=["GET"])
@admin_route
def dashboard_activity_heatmap():
    return success(data=admin_reports.activity_heatmap(
        year_raw=request.args.get("year"),
        term=_arg_lower("term", "sep"),
        contrib_type=_arg_lower("type", "all"),
        user_filter=_arg_lower("role", "all"),
    ))


# ----------------------------------------------------------
# Participants and mentors
# ----------------------------------------------------------

@api_bp.route("/admin/participants", methods=["GET"])
@admin_route
def list_participants():
    page, per_page = get_pagination()
    return success(data=admin_users.list_participants(
        role=_arg_lower("role"),
        account_status=_arg_lower("account_status"),
        search=_arg("search"),
        onboarding_filter=_arg_lower("onboarding_status"),
        page=page,
        per_page=per_page,
    ))


@api_bp.route("/admin/mentors", methods=["GET"])
@admin_route
def list_mentors():
    page, per_page = get_pagination()
    return success(data=admin_users.list_mentors(
        availability=_arg_lower("is_available"),
        category=_arg_lower("category"),
        search=_arg("search"),
        page=page,
        per_page=per_page,
    ))


@api_bp.route("/admin/mentors", methods=["POST"])
@admin_route
def onboard_mentor():
    mentor = admin_users.onboard_mentor(_require_json(), actor=current_user())
    return success(data={"mentor": mentor}, message="Mentor onboarded.", status=201)


@api_bp.route("/admin/mentors/external", methods=["POST"])
@admin_route
def onboard_external_mentor():
    mentor = admin_users.onboard_external_mentor(_require_json(), actor=current_user())
    return success(data={"mentor": mentor}, message="Mentor onboarded.", status=201)


@api_bp.route("/admin/mentors/<uuid:user_id>", methods=["PATCH"])
@admin_route
def update_mentor(user_id):
    user = admin_users.get_mentor(user_id)
    mentor = admin_users.update_mentor(user, _require_json(), actor=current_user())
    return success(data={"mentor": mentor}, message="Mentor updated.")


@api_bp.route("/admin/mentors", methods=["PATCH"])
@admin_route
def update_mentor_by_body():
    data = _require_json()
    user_id = parse_uuid(data.get("user_id") or data.get("mentor_id"))
    if user_id is None:
        raise AdminError("user_id is required.")
    user = admin_users.get_mentor(user_id)
    mentor = admin_users.update_mentor(user, data, actor=current_user())
    return success(data={"mentor": mentor}, message="Mentor updated.")


@api_bp.route("/admin/mentors/<uuid:mentor_id>/verify", methods=["POST"])
@admin_route
def verify_mentor(mentor_id):
    user = admin_users.get_mentor(mentor_id)
    data = json_body() or {}
    mentor = admin_users.verify_mentor(user, data.get("is_verified", True), actor=current_user())
    return success(data={"mentor": mentor}, message="Mentor verification status updated.")


# ----------------------------------------------------------
# Connections
# ----------------------------------------------------------

@api_bp.route("/admin/connections", methods=["GET"])
@admin_route
def list_connections():
    page, per_page = get_pagination()
    return success(data=admin_connections.list_connections(
        status=_arg_lower("status"),
        search=_arg("search"),
        page=page,
        per_page=per_page,
    ))


# ----------------------------------------------------------
# Reports
# ----------------------------------------------------------

@api_bp.route("/admin/reports/summary", methods=["GET"])
@admin_route
def reports_summary():
    date_from, date_to = _date_range()
    return success(data=admin_reports.reports_summary(date_from, date_to))


@api_bp.route("/admin/reports/executive-pack", methods=["GET"])
@limiter.limit("8 per minute")
@admin_route
def executive_report_pack():
    date_from, date_to = _date_range()
    return success(data=report_packs.executive_pack(date_from, date_to))


@api_bp.route("/admin/reports/participants-pack", methods=["GET"])
@limiter.limit("8 per minute")
@admin_route
def participants_report_pack():
    return success(data=report_packs.participants_pack(current_user()))


@api_bp.route("/admin/reports/allotments-pack", methods=["GET"])
@limiter.limit("8 per minute")
@admin_route
def allotments_report_pack():
    return success(data=report_packs.allotments_pack())


@api_bp.route("/admin/progress-reports", methods=["GET"])
@admin_route
def admin_list_progress_reports():
    page, per_page = get_pagination()
    return success(data=admin_reports.progress_reports(
        status_filter=_arg_lower("overall_progress"),
        relationship_id_raw=request.args.get("relationship_id"),
        page=page,
        per_page=per_page,
    ))


@api_bp.route("/admin/reports/export.csv", methods=["GET"])
@admin_route
def export_csv():
    date_from, date_to = _date_range()
    body, filename = admin_reports.participants_csv(
        role=_arg_lower("role"),
        account_status=_arg_lower("account_status"),
        date_from=date_from,
        date_to=date_to,
        actor=current_user(),
    )
    return Response(
        body,
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


# ----------------------------------------------------------
# POST /api/v1/admin/allotments/run (API-019)
# ----------------------------------------------------------

@api_bp.route("/admin/allotments/run", methods=["POST"])
@admin_route
def run_allotments():
    data = request.get_json(silent=True)
    if data is None:
        data = {}
    elif not isinstance(data, dict):
        raise AdminError("Request body must be a JSON object.")

    dry_run = data.get("dry_run", False)
    if not isinstance(dry_run, bool):
        raise AdminError("dry_run must be a boolean.")

    min_score = data.get("min_score", 0.0)
    if isinstance(min_score, bool) or not isinstance(min_score, (int, float)) or min_score < 0:
        raise AdminError("min_score must be a non-negative number.")

    student_ids = None
    if data.get("student_ids") is not None:
        if not isinstance(data["student_ids"], list):
            raise AdminError("student_ids must be a list of UUIDs.")
        student_ids = []
        for raw_id in data["student_ids"]:
            parsed = parse_uuid(raw_id)
            if parsed is None:
                raise AdminError(f"Invalid student UUID: {raw_id}")
            student_ids.append(parsed)

    result = run_batch_allotment(
        actor=current_user(),
        dry_run=dry_run,
        min_score=float(min_score),
        student_ids=student_ids,
    )
    msg = "Batch allotment dry run completed." if dry_run else "Batch allotment completed."
    return success(data=result, message=msg)
