import hashlib
import hmac
import os
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Header, HTTPException

from app.db import connect, public_user, user_by_id

DEV_SECRET = "dev-only-change-me-before-anyone-else-uses-this"


def secret() -> str:
    return os.environ.get("JWT_SECRET", DEV_SECRET)


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 120_000)
    return f"{salt.hex()}${digest.hex()}"


def check_password(password: str, stored: str) -> bool:
    try:
        salt_hex, digest_hex = stored.split("$", 1)
    except ValueError:
        return False
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), 120_000)
    return hmac.compare_digest(digest.hex(), digest_hex)


def make_token(user_id: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(days=7)).timestamp()),
    }
    return jwt.encode(payload, secret(), algorithm="HS256")


def current_user(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Login required")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(token, secret(), algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Login required")
    conn = connect()
    try:
        user = user_by_id(conn, payload.get("sub"))
    finally:
        conn.close()
    if not user:
        raise HTTPException(status_code=401, detail="Login required")
    return user


def require_admin(user: dict) -> None:
    if user["role"] not in ("admin", "iic"):
        raise HTTPException(status_code=403, detail="Admin only")


def only_self(user: dict, user_id: str) -> None:
    if user["id"] != user_id and user["role"] not in ("admin", "iic"):
        raise HTTPException(status_code=403, detail="You cannot open someone else's record")


def as_public(user: dict) -> dict:
    return public_user(user)
