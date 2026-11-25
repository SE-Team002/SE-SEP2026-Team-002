"""Secure file upload helpers for CVs and chat attachments."""

import os
import uuid
from pathlib import Path

from flask import current_app
from werkzeug.utils import secure_filename

CHAT_ALLOWED_EXTENSIONS = {"pdf", "docx", "png", "jpg", "jpeg"}
RESUME_ALLOWED_EXTENSIONS = {"pdf", "docx", "png", "jpg", "jpeg"}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


def upload_root() -> Path:
    root = Path(current_app.config.get("UPLOAD_FOLDER") or Path(current_app.root_path).parent / "uploads")
    root.mkdir(parents=True, exist_ok=True)
    return root


def save_uploaded_file(file_storage, scope: str, owner_id: str, allowed_extensions=None):
    """
    Validate and save a Flask FileStorage object under UPLOAD_FOLDER/<scope>/<owner_id>/.
    Returns (metadata_dict, error_message).
    """
    if file_storage is None or not getattr(file_storage, "filename", ""):
        return None, "A file must be attached."

    original_name = secure_filename(file_storage.filename)
    if not original_name or "." not in original_name:
        return None, "Uploaded file must have a valid filename and extension."

    ext = original_name.rsplit(".", 1)[1].lower()
    allowed = allowed_extensions or CHAT_ALLOWED_EXTENSIONS
    if ext not in allowed:
        return None, f"Unsupported file type '.{ext}'. Allowed types: {', '.join(sorted(allowed))}."

    file_storage.stream.seek(0, os.SEEK_END)
    size = file_storage.stream.tell()
    file_storage.stream.seek(0)

    if size <= 0:
        return None, "Uploaded file cannot be empty."
    if size > MAX_UPLOAD_BYTES:
        return None, "Uploaded file cannot exceed 10 MB."

    stored_name = f"{uuid.uuid4().hex}_{original_name}"
    target_dir = upload_root() / scope / str(owner_id)
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / stored_name
    file_storage.save(str(target_path))

    rel_path = f"{scope}/{owner_id}/{stored_name}"
    return {
        "stored_name": stored_name,
        "original_name": original_name,
        "relative_path": rel_path,
        "url": f"/api/v1/uploads/{rel_path}",
        "file_type": file_storage.mimetype or f"application/{ext}",
        "file_size": size,
    }, None
