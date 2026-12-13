"""Profile embedding generation (all-MiniLM-L6-v2) and cosine similarity helpers."""

import hashlib
import logging
import math
import os
import re
import threading

from flask import current_app, has_app_context

MODEL_NAME = "all-MiniLM-L6-v2"
# Optional local directory holding the model (see scripts/download_embedding_model.py),
# so production never downloads from the Hugging Face hub at startup.
MODEL_PATH_ENV = "EMBEDDING_MODEL_PATH"
EMBEDDING_DIM = 384

_MODEL = None
_MODEL_LOAD_FAILED = False
_MODEL_LOAD_ERROR = None
_MODEL_WARMING = False
_MODEL_LOCK = threading.Lock()
_WORD_RE = re.compile(r"[a-z0-9]+")
_DEFAULT_LOGGER = logging.getLogger(__name__)


def _load_model_sync(logger=None):
    """Load SentenceTransformer under lock."""
    global _MODEL, _MODEL_LOAD_FAILED, _MODEL_LOAD_ERROR, _MODEL_WARMING
    log = logger or _DEFAULT_LOGGER
    with _MODEL_LOCK:
        if _MODEL is not None:
            _MODEL_WARMING = False
            return _MODEL
        if _MODEL_LOAD_FAILED:
            _MODEL_WARMING = False
            return None
        try:
            from sentence_transformers import SentenceTransformer

            source = os.getenv(MODEL_PATH_ENV) or MODEL_NAME
            log.info("Loading embedding model %s...", source)
            _MODEL = SentenceTransformer(source)
            log.info("Embedding model %s loaded and ready.", source)
            return _MODEL
        except Exception as exc:
            _MODEL_LOAD_FAILED = True
            _MODEL_LOAD_ERROR = str(exc).split("\n")[0][:300]
            log.error(
                "Failed to load embedding model %s; matching will use the lower-quality "
                "token-hash fallback until the server restarts: %s",
                MODEL_NAME,
                exc,
            )
            return None
        finally:
            _MODEL_WARMING = False


def warmup_embedding_model_async(logger=None):
    """Preload SentenceTransformer in a background daemon thread so requests never block."""
    global _MODEL_WARMING
    if _MODEL is not None or _MODEL_LOAD_FAILED or _MODEL_WARMING:
        return
    if has_app_context() and current_app.config.get("TESTING"):
        return

    _MODEL_WARMING = True
    log = logger or _DEFAULT_LOGGER
    log.info("Starting background preload for embedding model %s.", MODEL_NAME)
    thread = threading.Thread(
        target=_load_model_sync,
        args=(log,),
        name="embedding-model-warmup",
        daemon=True,
    )
    thread.start()


def embedding_status():
    """Report whether semantic matching uses the real model or the fallback."""
    if _MODEL is not None:
        state = "ready"
    elif _MODEL_WARMING:
        state = "loading"
    elif _MODEL_LOAD_FAILED:
        state = "fallback"
    elif has_app_context() and current_app.config.get("TESTING"):
        state = "disabled"
    else:
        state = "not_loaded"
    status = {
        "model": os.getenv(MODEL_PATH_ENV) or MODEL_NAME,
        "state": state,
        "using_fallback": state != "ready",
    }
    if _MODEL_LOAD_ERROR:
        status["error"] = _MODEL_LOAD_ERROR
    return status


def model_ready():
    """True once the SentenceTransformer model is loaded."""
    return _MODEL is not None


def _get_model():
    """Return loaded SentenceTransformer, or None while background warmup / TESTING is active."""
    if _MODEL is not None:
        return _MODEL
    if _MODEL_LOAD_FAILED or _MODEL_WARMING:
        return None
    if has_app_context() and current_app.config.get("TESTING"):
        return None

    return _load_model_sync()


def _fallback_embedding(text):
    """Deterministic 384-dim L2-normalized token vector for TESTING / offline fallback."""
    vec = [0.0] * EMBEDDING_DIM
    tokens = _WORD_RE.findall((text or "").lower())
    if not tokens:
        return vec

    for token in tokens:
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "big") % EMBEDDING_DIM
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign

    norm = math.sqrt(sum(v * v for v in vec))
    if norm <= 0.0:
        return vec
    return [round(v / norm, 6) for v in vec]


def compute_embedding(text, require_model=False):
    """
    Return a 384-dim normalized embedding list for profile text.

    Model and fallback vectors live in different spaces and must never be
    compared with each other. Pass ``require_model=True`` when the vector will
    be stored: it returns None instead of a fallback vector, and matching
    recomputes on demand.
    """
    cleaned = (text or "").strip()
    if not cleaned:
        return None

    model = _get_model()
    if model is not None:
        try:
            encoded = model.encode(cleaned, normalize_embeddings=True)
            return [round(float(x), 6) for x in encoded.tolist()]
        except Exception:
            _DEFAULT_LOGGER.exception("Embedding model failed to encode profile text.")

    if require_model:
        return None
    return _fallback_embedding(cleaned)


def cosine_similarity(vec_a, vec_b):
    """Compute cosine similarity in [0.0, 1.0] between two embedding vectors."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0

    dot = sum(float(a) * float(b) for a, b in zip(vec_a, vec_b))
    norm_a = math.sqrt(sum(float(a) * float(a) for a in vec_a))
    norm_b = math.sqrt(sum(float(b) * float(b) for b in vec_b))
    if norm_a <= 0.0 or norm_b <= 0.0:
        return 0.0

    score = dot / (norm_a * norm_b)
    return max(0.0, min(1.0, round(score, 4)))


def _join_items(values):
    if not values:
        return ""
    if isinstance(values, (list, tuple, set)):
        return ", ".join(str(v).strip() for v in values if str(v).strip())
    return str(values).strip()


def build_student_profile_text(profile):
    """Serialize StudentProfile fields into canonical text for embedding."""
    if profile is None:
        return ""
    parts = [
        f"Current position: {(getattr(profile, 'current_position', None) or '').strip()}",
        f"Skills: {_join_items(profile.skills)}",
        f"Interests: {_join_items(profile.career_interests)}",
        f"Target roles: {_join_items(profile.target_roles)}",
        f"Domains: {_join_items(profile.preferred_domains)}",
        f"Industries: {_join_items(profile.target_industries)}",
        f"Needs: {(profile.mentoring_needs or '').strip()}",
    ]
    return " | ".join(p for p in parts if not p.endswith(": "))


def build_mentor_profile_text(profile):
    """Serialize MentorProfile fields into canonical text for embedding."""
    if profile is None:
        return ""
    parts = [
        f"Role: {(profile.current_role or '').strip()}",
        f"Industry: {(profile.industry or '').strip()}",
        f"Track: {(profile.degree_track or '').strip()}",
        f"Skills: {_join_items(profile.skills)}",
        f"Specializations: {_join_items(profile.specializations)}",
        f"Bio: {(profile.bio or '').strip()}",
    ]
    return " | ".join(p for p in parts if not p.endswith(": "))
