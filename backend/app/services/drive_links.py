"""Validate Google Drive resume links.

Students share their resume as a Google Drive file (PDF etc.) or a Google Doc.
A link is accepted only when:

1. it is a real Drive / Docs link, and
2. Google serves it to a signed-out visitor, i.e. sharing is
   "Anyone with the link".

For safety the server never requests the URL the student typed. It extracts
the file ID and builds the Google address itself, so a crafted link cannot make
the backend call any other host.
"""

import re
from urllib.parse import parse_qs, urlparse

import requests

_ID = r"[A-Za-z0-9_-]{10,200}"
_FILE_PATH_RE = re.compile(rf"^/file/d/({_ID})(?:/|$)")
_DOC_PATH_RE = re.compile(rf"^/document/d/({_ID})(?:/|$)")
_ID_ONLY_RE = re.compile(rf"^{_ID}$")

_GOOGLE_HOSTS = ("google.com", "googleusercontent.com")
_TIMEOUT = (4, 8)
_HEADERS = {"User-Agent": "Mozilla/5.0 (MentorLink resume link check)"}

PUBLIC = "public"
RESTRICTED = "restricted"
NOT_FOUND = "not_found"
UNAVAILABLE = "unavailable"

MESSAGES = {
    "invalid": (
        "Please paste a Google Drive link to your resume, for example "
        "https://drive.google.com/file/d/<file-id>/view"
    ),
    RESTRICTED: (
        "Your resume link is private. In Google Drive choose Share > General access > "
        "'Anyone with the link' (Viewer), then paste the link again."
    ),
    NOT_FOUND: "No Google Drive file was found at this link. Check that you copied the full link.",
    UNAVAILABLE: "We could not reach Google Drive to check the link. Please try again in a minute.",
}


def parse_drive_link(url):
    """Return {"file_id", "kind", "url"} for a Drive/Docs link, else None.

    ``url`` in the result is the clean link that is stored and shown.
    """
    text = str(url or "").strip()
    if not text or len(text) > 500:
        return None
    parsed = urlparse(text)
    if parsed.scheme not in {"http", "https"}:
        return None
    host = (parsed.hostname or "").lower()
    path = parsed.path or ""

    if host == "drive.google.com":
        match = _FILE_PATH_RE.match(path)
        if match:
            file_id = match.group(1)
        elif path in {"/open", "/uc"}:
            file_id = (parse_qs(parsed.query).get("id") or [""])[0]
            if not _ID_ONLY_RE.match(file_id):
                return None
        else:
            return None
        return {
            "file_id": file_id,
            "kind": "file",
            "url": f"https://drive.google.com/file/d/{file_id}/view",
        }

    if host == "docs.google.com":
        match = _DOC_PATH_RE.match(path)
        if not match:
            return None
        file_id = match.group(1)
        return {
            "file_id": file_id,
            "kind": "document",
            "url": f"https://docs.google.com/document/d/{file_id}/view",
        }
    return None


def _is_google_host(location):
    host = (urlparse(location).hostname or "").lower()
    return any(host == h or host.endswith("." + h) for h in _GOOGLE_HOSTS)


def _fetch(url):
    """GET without following redirects; returns (status_code, location)."""
    response = requests.get(
        url, allow_redirects=False, timeout=_TIMEOUT, headers=_HEADERS, stream=True
    )
    try:
        return response.status_code, response.headers.get("Location", "")
    finally:
        response.close()


def check_public_access(link):
    """Ask Google, as a signed-out visitor, whether ``link`` can be opened.

    Returns PUBLIC, RESTRICTED, NOT_FOUND or UNAVAILABLE.
    """
    url = link["url"]
    try:
        for _ in range(4):  # follow a few redirects, but only within Google
            status, location = _fetch(url)
            if status == 200:
                return PUBLIC
            if status in (401, 403):
                return RESTRICTED
            if status in (404, 410):
                return NOT_FOUND
            if status in (301, 302, 303, 307, 308) and location:
                if not location.startswith("http"):
                    location = f"https://{urlparse(url).hostname}{location}"
                host = (urlparse(location).hostname or "").lower()
                if host == "accounts.google.com":
                    return RESTRICTED  # Google wants the visitor to sign in
                if not _is_google_host(location):
                    return UNAVAILABLE
                url = location
                continue
            return UNAVAILABLE
    except requests.RequestException:
        return UNAVAILABLE
    return UNAVAILABLE


def validate_resume_link(url):
    """Return (clean_url, None) when the link is a public Drive file,
    otherwise (None, (message, http_status))."""
    link = parse_drive_link(url)
    if link is None:
        return None, (MESSAGES["invalid"], 400)
    status = check_public_access(link)
    if status == PUBLIC:
        return link["url"], None
    if status == UNAVAILABLE:
        return None, (MESSAGES[UNAVAILABLE], 503)
    return None, (MESSAGES[status], 400)
