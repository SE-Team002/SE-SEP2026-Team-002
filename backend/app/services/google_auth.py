import time

import requests

GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


class GoogleTokenError(Exception):
    pass


def verify_google_id_token(id_token: str, client_id: str) -> dict:
    try:
        from google.auth.transport.requests import Request
        from google.oauth2 import id_token as google_id_token
    except ImportError:
        return _verify_via_tokeninfo(id_token, client_id)

    try:
        claims = google_id_token.verify_oauth2_token(id_token, Request(), client_id)
    except Exception as exc:
        raise GoogleTokenError("Google ID token is invalid or expired.") from exc

    return _validate_claims(claims, client_id)


def _verify_via_tokeninfo(id_token: str, client_id: str) -> dict:
    try:
        response = requests.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": id_token},
            timeout=10,
        )
    except requests.RequestException as exc:
        raise GoogleTokenError("Unable to reach Google for token verification.") from exc

    if response.status_code != 200:
        raise GoogleTokenError("Google ID token is invalid or expired.")

    return _validate_claims(response.json(), client_id)


def _validate_claims(claims: dict, client_id: str) -> dict:
    if claims.get("aud") != client_id:
        raise GoogleTokenError("Google ID token was issued for a different client.")

    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise GoogleTokenError("Google ID token has an invalid issuer.")

    if not claims.get("email"):
        raise GoogleTokenError("Google ID token does not contain an email address.")

    if claims.get("email_verified") not in (True, "true"):
        raise GoogleTokenError("Google email address is not verified.")

    try:
        expires_at = int(claims.get("exp", 0))
    except (TypeError, ValueError):
        raise GoogleTokenError("Google ID token has an invalid expiry.") from None

    if expires_at <= time.time():
        raise GoogleTokenError("Google ID token is expired.")

    return claims
