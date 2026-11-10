import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.db import many, one, public_message, session
from app.security import current_user

router = APIRouter(tags=["messages"])


class MessageBody(BaseModel):
    content: str


def _active_pair(conn, user: dict, relationship_id: str):
    row = one(conn, "SELECT * FROM relationships WHERE id = ?", (relationship_id,))
    if not row or row["status"] != "active":
        raise HTTPException(status_code=404, detail="No active mentorship")
    if user["id"] not in (row["student_id"], row["mentor_id"]):
        raise HTTPException(status_code=403, detail="Messages stay between the student and the mentor")
    return row


@router.get("/relationships/{relationship_id}/messages")
def list_messages(relationship_id: str, user: dict = Depends(current_user)):
    with session() as conn:
        _active_pair(conn, user, relationship_id)
        rows = many(
            conn,
            "SELECT * FROM messages WHERE relationship_id = ? ORDER BY sent_at",
            (relationship_id,),
        )
        return [public_message(conn, row) for row in rows]


@router.post("/relationships/{relationship_id}/messages")
def send_message(relationship_id: str, body: MessageBody, user: dict = Depends(current_user)):
    content = body.content.strip()
    if not content:
        raise HTTPException(status_code=400, detail="Message is empty")
    with session() as conn:
        _active_pair(conn, user, relationship_id)
        message_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc).isoformat()
        conn.execute(
            """
            INSERT INTO messages (id, relationship_id, sender_id, content, sent_at, is_read)
            VALUES (?, ?, ?, ?, ?, 0)
            """,
            (message_id, relationship_id, user["id"], content, now),
        )
        return public_message(conn, one(conn, "SELECT * FROM messages WHERE id = ?", (message_id,)))


@router.post("/relationships/{relationship_id}/messages/read")
def mark_read(relationship_id: str, user: dict = Depends(current_user)):
    with session() as conn:
        _active_pair(conn, user, relationship_id)
        conn.execute(
            """
            UPDATE messages SET is_read = 1
            WHERE relationship_id = ? AND sender_id != ?
            """,
            (relationship_id, user["id"]),
        )
        return {"ok": True}
