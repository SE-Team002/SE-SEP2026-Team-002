import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.db import many, mentor_profile, one, public_request, session
from app.security import current_user, require_admin

router = APIRouter(prefix="/admin", tags=["admin"])


class NoteBody(BaseModel):
    notes: str | None = None


class ReasonBody(BaseModel):
    reason: str


def _page(rows: list, page: int, page_size: int) -> dict:
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)
    total = len(rows)
    start = (page - 1) * page_size
    return {
        "data": rows[start:start + page_size],
        "total": total,
        "page": page,
        "pageSize": page_size,
        "totalPages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/requests/pending")
def pending(page: int = Query(1, ge=1), pageSize: int = Query(20, ge=1, le=100), user: dict = Depends(current_user)):
    require_admin(user)
    with session() as conn:
        rows = many(
            conn,
            "SELECT * FROM mentorship_requests WHERE status = 'mentor_accepted' ORDER BY updated_at",
        )
        return _page([public_request(conn, row) for row in rows], page, pageSize)


@router.get("/requests")
def all_requests(
    status: str | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    user: dict = Depends(current_user),
):
    require_admin(user)
    with session() as conn:
        if status:
            rows = many(conn, "SELECT * FROM mentorship_requests WHERE status = ? ORDER BY created_at DESC", (status,))
        else:
            rows = many(conn, "SELECT * FROM mentorship_requests ORDER BY created_at DESC")
        return _page([public_request(conn, row) for row in rows], page, pageSize)


@router.post("/requests/{request_id}/approve")
def approve(request_id: str, body: NoteBody, user: dict = Depends(current_user)):
    require_admin(user)
    with session() as conn:
        row = one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,))
        if not row:
            raise HTTPException(status_code=404, detail="Request not found")
        if row["status"] != "mentor_accepted":
            raise HTTPException(status_code=409, detail="The mentor has to accept before an admin can approve")
        mentor = mentor_profile(conn, row["mentor_id"])
        if not mentor or (mentor["active_mentee_count"] or 0) >= (mentor["max_mentees"] or 1):
            raise HTTPException(status_code=409, detail="This mentor has no open slot")
        existing = one(
            conn,
            "SELECT id FROM relationships WHERE student_id = ? AND status = 'active'",
            (row["student_id"],),
        )
        if existing:
            raise HTTPException(status_code=409, detail="This student already has an active mentor")
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE mentorship_requests SET status = 'approved', admin_notes = ?, updated_at = ? WHERE id = ?",
            ((body.notes or "").strip() or None, now, request_id),
        )
        relationship_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO relationships (
                id, request_id, student_id, mentor_id, status, primary_goal,
                meeting_frequency, start_date, meeting_count
            ) VALUES (?, ?, ?, ?, 'active', ?, 'monthly', ?, 0)
            """,
            (relationship_id, request_id, row["student_id"], row["mentor_id"], row["career_goal"], now),
        )
        count = (mentor["active_mentee_count"] or 0) + 1
        available = 0 if count >= (mentor["max_mentees"] or 1) else 1
        conn.execute(
            "UPDATE mentor_profiles SET active_mentee_count = ?, is_available = ? WHERE user_id = ?",
            (count, available, row["mentor_id"]),
        )
        return public_request(conn, one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,)))


@router.post("/requests/{request_id}/reject")
def reject(request_id: str, body: ReasonBody, user: dict = Depends(current_user)):
    require_admin(user)
    reason = body.reason.strip()
    if not reason:
        raise HTTPException(status_code=400, detail="A reason is required")
    with session() as conn:
        row = one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,))
        if not row:
            raise HTTPException(status_code=404, detail="Request not found")
        if row["status"] in ("approved", "rejected"):
            raise HTTPException(status_code=409, detail="This request is already closed")
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            "UPDATE mentorship_requests SET status = 'rejected', admin_notes = ?, updated_at = ? WHERE id = ?",
            (reason, now, request_id),
        )
        return public_request(conn, one(conn, "SELECT * FROM mentorship_requests WHERE id = ?", (request_id,)))
