
"""
Authentication API endpoints.
Handles registration, login and JWT authentication
for Student and Mentor.
"""

import re
import secrets
import uuid
from datetime import datetime, timezone

from flask import Blueprint, current_app, request, jsonify
from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)
from sqlalchemy.exc import IntegrityError

from flask_jwt_extended import (
    jwt_required,
    get_jwt,
    get_jwt_identity,
    create_access_token,
    create_refresh_token,
    decode_token,
    set_refresh_cookies,
    unset_refresh_cookies,
)

from app.extensions import db, limiter
from app.models.token_blocklist import TokenBlocklist
from app.models.user import User
from app.services.profiles import user_completeness
from app.services.google_auth import GoogleTokenError, verify_google_id_token
from app.services import notifications
from app.utils.audit import record_audit
from app.utils.auth import (
    ONBOARDING_SCOPE,
    ONBOARDING_STATUSES,
    current_role,
    current_user,
    roles_required,
)
from app.utils.responses import error, success


auth_bp = Blueprint("auth", __name__, url_prefix="/auth")

ROLE_PERMISSIONS = {
    "student": [
        "profile:read",
        "profile:write",
        "mentorship:read",
        "session:write",
        "message:write",
        "progress:write",
        "reallotment:request",
    ],
    "mentor": [
        "profile:read",
        "profile:write",
        "mentorship:read",
        "mentorship:respond",
        "session:write",
        "message:write",
        "progress:write",
    ],
    "admin": [
        "admin:read",
        "admin:write",
        "reports:read",
        "reallotment:decide",
    ],
}


# ==========================================================
# HELPER: NORMALIZE ENUM VALUES
# ==========================================================

def get_enum_value(value):
    """Return enum value as a lowercase string."""
    return (
        value.value if hasattr(value, "value") else str(value)
    ).lower()


def domain_matches(domain, allowed_domain):
    """Return True for the allowed domain or one of its subdomains."""
    domain = str(domain or "").strip().lower()
    allowed_domain = str(allowed_domain or "").strip().lower()
    if not domain or not allowed_domain:
        return False
    return domain == allowed_domain or domain.endswith(f".{allowed_domain}")


# ==========================================================
# USER REGISTRATION
# POST /api/auth/register
# ==========================================================

@auth_bp.route("/register", methods=["POST"])
@limiter.limit("5 per minute;30 per hour")
def register_user():

    try:
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "success": False,
                "message": "A valid JSON request body is required."
            }), 400

        email = str(data.get("email") or "").strip().lower()
        password = data.get("password")
        display_name = str(data.get("display_name") or "").strip()
        role = str(data.get("role") or "student").strip().lower()

        # Validate mandatory fields
        if not email or not password or not display_name:
            return jsonify({
                "success": False,
                "message": "Email, password and display_name are required."
            }), 400

        # Validate email
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            return jsonify({
                "success": False,
                "message": "Invalid email address."
            }), 400

        # Validate password
        if not isinstance(password, str) or len(password) < 8:
            return jsonify({
                "success": False,
                "message": "Password must contain at least 8 characters."
            }), 400

        # Validate display name
        if len(display_name) > 150:
            return jsonify({
                "success": False,
                "message": "Display name cannot exceed 150 characters."
            }), 400

        # Allow only student and mentor registration
        if role not in ["student", "mentor"]:
            return jsonify({
                "success": False,
                "message": "Allowed roles are student and mentor."
            }), 400

        # Real mentors use Google sign-up; the password path is test-only.
        if role == "mentor" and not current_app.config.get(
            "ALLOW_PASSWORD_MENTOR_REGISTRATION", False
        ):
            return jsonify({
                "success": False,
                "message": "Mentor accounts must be created with Google sign-up."
            }), 400

        # Students must use their institute address (same rule as Google sign-in).
        allowed_domain = str(current_app.config.get("GOOGLE_ALLOWED_DOMAIN") or "").strip().lower()
        if (
            role == "student"
            and allowed_domain
            and not domain_matches(email.rsplit("@", 1)[-1], allowed_domain)
        ):
            return jsonify({
                "success": False,
                "message": f"Students must register with their {allowed_domain} email address."
            }), 403

        # Check duplicate email
        existing_user = User.query.filter_by(email=email).first()

        if existing_user:
            return jsonify({
                "success": False,
                "message": "Email is already registered."
            }), 409

        # Determine account status
        account_status = (
            "active" if role == "student"
            else "pending_approval"
        )

        # Create user
        new_user = User(
            email=email,
            password_hash=generate_password_hash(password),
            display_name=display_name,
            role=role,
            account_status=account_status
        )

        db.session.add(new_user)
        db.session.flush()

        record_audit(
            "auth.register",
            actor=new_user,
            entity_type="user",
            entity_id=new_user.id,
            details={"role": role},
        )
        if role == "mentor":
            notifications.on_mentor_registered(new_user)

        db.session.commit()

        return jsonify({
            "success": True,
            "message": (
                "Registration successful."
                if role == "student"
                else "Mentor registration successful. Awaiting admin approval."
            ),
            "data": new_user.to_dict()
        }), 201

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "This email is already registered."
        }), 409

    except Exception:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Internal server error during registration."
        }), 500


# ==========================================================
# USER LOGIN
# POST /api/auth/login
# ==========================================================

@auth_bp.route("/login", methods=["POST"])
@limiter.limit("10 per minute;100 per hour")
def login_user():

    try:
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "success": False,
                "message": "A valid JSON request body is required."
            }), 400

        email = str(data.get("email") or "").strip().lower()
        password = data.get("password")

        if not email or not isinstance(password, str):
            return jsonify({
                "success": False,
                "message": "Email and password are required."
            }), 400

        # Find user
        user = User.query.filter_by(email=email).first()

        if not user:
            return jsonify({
                "success": False,
                "message": "Invalid email or password."
            }), 401

        # Verify password
        if not check_password_hash(user.password_hash, password):
            return jsonify({
                "success": False,
                "message": "Invalid email or password."
            }), 401

        role = get_enum_value(user.role)
        status = get_enum_value(user.account_status)

        # Verify role
        if role not in ["student", "mentor", "admin"]:
            return jsonify({
                "success": False,
                "message": "This account does not have platform access."
            }), 403

        # Verify account status — mentors awaiting admin approval can access
        # their dashboard and profile, while remaining hidden from Student Discover
        # until an admin approves them.
        if status != "active" and not (role == "mentor" and status == "pending_approval"):
            return jsonify({
                "success": False,
                "message": "Your account is not active.",
                "account_status": status
            }), 403

        # Generate JWT tokens
        access_token = create_access_token(
            identity=str(user.id),
            additional_claims={
                "role": role,
                "email": user.email
            }
        )

        refresh_token = create_refresh_token(
            identity=str(user.id)
        )

        record_audit(
            "auth.login",
            actor=user,
            entity_type="user",
            entity_id=user.id,
            details={"role": role},
        )
        db.session.commit()

        response = jsonify({
            "success": True,
            "message": "Login successful.",
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "Bearer",
            "user": user.to_dict()
        })
        set_refresh_cookies(response, refresh_token)
        return response, 200

    except Exception:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Internal server error during login."
        }), 500


# ==========================================================
# GOOGLE IDENTITY SERVICES CONFIG
# GET /api/auth/google/config
# ==========================================================

@auth_bp.route("/google/config", methods=["GET"])
def google_auth_config():
    client_id = str(current_app.config.get("GOOGLE_CLIENT_ID") or "").strip()

    return jsonify({
        "success": True,
        "enabled": bool(client_id),
        "client_id": client_id or None,
        "allowed_domain": current_app.config.get("GOOGLE_ALLOWED_DOMAIN") or None,
    }), 200


# ==========================================================
# GOOGLE SIGN IN / SIGN UP
# POST /api/auth/google
# ==========================================================

@auth_bp.route("/google", methods=["POST"])
@limiter.limit("10 per minute;100 per hour")
def google_auth():
    client_id = str(current_app.config.get("GOOGLE_CLIENT_ID") or "").strip()

    if not client_id:
        return jsonify({
            "success": False,
            "message": "Google sign-in is not configured on the server.",
        }), 503

    try:
        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return jsonify({
                "success": False,
                "message": "A valid JSON request body is required."
            }), 400

        id_token = str(data.get("id_token") or "").strip()
        if not id_token:
            return jsonify({
                "success": False,
                "message": "Google ID token is required."
            }), 400

        role = str(data.get("role") or "student").strip().lower()
        if role not in ["student", "mentor"]:
            return jsonify({
                "success": False,
                "message": "Allowed Google sign-up roles are student and mentor."
            }), 400

        claims = verify_google_id_token(id_token, client_id)

        email = str(claims.get("email") or "").strip().lower()
        hosted_domain = str(claims.get("hd") or "").strip().lower()
        allowed_domain = str(current_app.config.get("GOOGLE_ALLOWED_DOMAIN") or "").strip().lower()

        if not email:
            return jsonify({
                "success": False,
                "message": "Google account email is unavailable."
            }), 401

        email_domain = email.rsplit("@", 1)[-1]
        is_admin_email = email in (current_app.config.get("ADMIN_EMAILS") or set())

        user = User.query.filter_by(email=email).first()
        is_new_user = False

        # Students must use their institute Google account. Mentors (often
        # alumni or industry) and listed admins may use any Google account.
        if is_admin_email:
            account_role = "admin"
        elif user:
            account_role = get_enum_value(user.role)
        else:
            account_role = role

        if allowed_domain and account_role == "student" and (
            not domain_matches(email_domain, allowed_domain)
            or not domain_matches(hosted_domain, allowed_domain)
        ):
            return jsonify({
                "success": False,
                "message": (
                    f"Students must sign in with their {allowed_domain} Google account. "
                    "Mentors can sign up as a mentor from the Get started page."
                ),
            }), 403

        if not user:
            display_name = str(claims.get("name") or email.split("@")[0]).strip()[:150]
            new_role = "admin" if is_admin_email else role
            user = User(
                email=email,
                password_hash=generate_password_hash(secrets.token_urlsafe(32)),
                display_name=display_name,
                role=new_role,
                # Mentors wait for admin approval, the same as e-mail sign-up.
                account_status="pending_approval" if new_role == "mentor" else "active",
            )
            db.session.add(user)
            db.session.flush()
            is_new_user = True

            if new_role == "mentor":
                record_audit(
                    "auth.register",
                    actor=user,
                    entity_type="user",
                    entity_id=user.id,
                    details={"role": "mentor", "provider": "google"},
                )
                notifications.on_mentor_registered(user)
        elif is_admin_email and get_enum_value(user.role) != "admin":
            user.role = "admin"
            user.account_status = "active"

        role = get_enum_value(user.role)
        status = get_enum_value(user.account_status)

        if role not in ["student", "mentor", "admin"]:
            return jsonify({
                "success": False,
                "message": "This account does not have platform access."
            }), 403

        # Mentors awaiting admin approval can complete onboarding and access
        # their mentor dashboard; their profile stays hidden from Student
        # Discover until an admin approves the account.
        pending_mentor = status == "pending_approval" and role == "mentor"
        if status != "active" and not pending_mentor:
            return jsonify({
                "success": False,
                "message": "Your account is not active.",
                "account_status": status
            }), 403

        access_claims = {"role": role, "email": user.email, "provider": "google"}
        access_token = create_access_token(
            identity=str(user.id),
            additional_claims=access_claims,
        )
        refresh_token = create_refresh_token(
            identity=str(user.id),
        )

        record_audit(
            "auth.google_register" if is_new_user else "auth.google_login",
            actor=user,
            entity_type="user",
            entity_id=user.id,
            details={"role": role, "email": email},
        )
        db.session.commit()

        response = jsonify({
            "success": True,
            "message": (
                "Mentor sign-up received. Complete your profile to access your mentor "
                "dashboard; students will see your profile after admin approval."
                if pending_mentor
                else "Google authentication successful."
            ),
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "Bearer",
            "user": user.to_dict(),
            "is_new_user": is_new_user,
            "account_status": status,
            "onboarding_only": False,
        })
        set_refresh_cookies(response, refresh_token)
        return response, 200

    except GoogleTokenError as exc:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": str(exc),
        }), 401

    except Exception:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": "Internal server error during Google authentication."
        }), 500


# ==========================================================
# REFRESH ACCESS TOKEN
# POST /api/auth/refresh
# ==========================================================

@auth_bp.route("/refresh", methods=["POST"])
@limiter.limit("30 per minute")
@jwt_required(refresh=True)
def refresh_access_token():

    try:
        user_id = get_jwt_identity()

        user_uuid = uuid.UUID(str(user_id))
        user = db.session.get(User, user_uuid)

        if not user:
            return jsonify({
                "success": False,
                "message": "User account not found."
            }), 401

        status = get_enum_value(user.account_status)
        role = get_enum_value(user.role)
        refresh_scope = str(get_jwt().get("access_scope") or "").lower()

        if role not in ["student", "mentor", "admin"]:
            return jsonify({
                "success": False,
                "message": "Account role is not permitted."
            }), 403

        pending_mentor_refresh = status == "pending_approval" and role == "mentor"

        if status != "active" and not pending_mentor_refresh:
            return jsonify({
                "success": False,
                "message": "Account is not active.",
                "account_status": status
            }), 403

        new_claims = {"role": role, "email": user.email}
        if pending_mentor_refresh and refresh_scope == ONBOARDING_SCOPE:
            new_claims["access_scope"] = ONBOARDING_SCOPE

        new_access_token = create_access_token(
            identity=str(user.id),
            additional_claims=new_claims
        )

        return jsonify({
            "success": True,
            "access_token": new_access_token,
            "token_type": "Bearer",
            "user": user.to_dict(),
        }), 200

    except (ValueError, TypeError, AttributeError):
        return jsonify({
            "success": False,
            "message": "Invalid user identity."
        }), 401

    except Exception:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Unable to refresh access token."
        }), 500


# ==========================================================
# LOGOUT
# POST /api/auth/logout
# ==========================================================

@auth_bp.route("/logout", methods=["POST"])
@jwt_required()
def logout_user():
    """Revoke the access token plus the refresh token (body or cookie)."""
    access_claims = get_jwt()
    identity = str(get_jwt_identity())
    tokens_to_revoke = [(access_claims["jti"], access_claims["type"])]

    data = request.get_json(silent=True) or {}
    refresh_token = data.get("refresh_token") if isinstance(data, dict) else None
    from_cookie = False
    if not refresh_token:
        refresh_token = request.cookies.get(
            current_app.config.get("JWT_REFRESH_COOKIE_NAME", "")
        )
        from_cookie = bool(refresh_token)

    if refresh_token:
        try:
            refresh_claims = decode_token(refresh_token, allow_expired=True)
        except Exception:
            refresh_claims = None

        if refresh_claims is None or refresh_claims.get("type") != "refresh":
            if not from_cookie:
                return error("Invalid refresh token.", 400)
        elif str(refresh_claims.get("sub")) != identity:
            if not from_cookie:
                return error("Refresh token does not belong to this user.", 403)
        else:
            tokens_to_revoke.append((refresh_claims["jti"], refresh_claims["type"]))

    try:
        for jti, token_type in tokens_to_revoke:
            if not TokenBlocklist.query.filter_by(jti=jti).first():
                db.session.add(TokenBlocklist(
                    jti=jti,
                    token_type=token_type,
                    user_identity=identity,
                    revoked_at=datetime.now(timezone.utc),
                ))

        record_audit(
            "auth.logout",
            actor_role=access_claims.get("role"),
            entity_type="user",
            entity_id=identity,
            details={"revoked_tokens": len(tokens_to_revoke)},
        )
        db.session.commit()
    except Exception:
        db.session.rollback()
        current_app.logger.exception("Logout failed")
        return error("Unable to logout.", 500)

    response, status = success(
        message="Logout successful.",
        revoked_tokens=len(tokens_to_revoke),
    )
    unset_refresh_cookies(response)
    return response, status


# ==========================================================
# VALIDATE STUDENT OR MENTOR
# GET /api/auth/validate
# ==========================================================

@auth_bp.route("/validate", methods=["GET"])
@roles_required(allowed_statuses=ONBOARDING_STATUSES)
def validate_user():
    return success(
        message="Authentication successful.",
        authenticated=True,
        role=current_role(),
        user=current_user().to_dict(),
    )


# ==========================================================
# CURRENT USER
# GET /api/auth/me
# ==========================================================

@auth_bp.route("/me", methods=["GET"])
@roles_required(allowed_statuses=ONBOARDING_STATUSES)
def current_user_profile():
    user = current_user()
    role = current_role()
    return success(
        user=user.to_dict(),
        role=role,
        permissions=ROLE_PERMISSIONS.get(role, []),
        onboarding=user_completeness(user),
    )


# ==========================================================
# UPDATE CURRENT USER
# PATCH /api/auth/me
# ==========================================================

@auth_bp.route("/me", methods=["PATCH"])
@roles_required("student", "mentor", "admin", allowed_statuses=ONBOARDING_STATUSES)
def update_current_user_profile():
    user = current_user()
    data = request.get_json(silent=True) or {}

    display_name = data.get("display_name")
    if display_name is not None:
        if not isinstance(display_name, str) or not display_name.strip():
            return jsonify({
                "success": False,
                "message": "display_name must be a non-empty string.",
            }), 400
        display_name = display_name.strip()
        if len(display_name) > 150:
            return jsonify({
                "success": False,
                "message": "display_name must be 150 characters or fewer.",
            }), 400
        user.display_name = display_name

    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": "Unable to update profile.",
        }), 500

    return success(
        message="Profile updated.",
        user=user.to_dict(),
    )


# ==========================================================
# VALIDATE STUDENT / MENTOR
# GET /api/auth/validate/student, /api/auth/validate/mentor
# ==========================================================

@auth_bp.route("/validate/student", methods=["GET"])
@roles_required("student")
def validate_student():
    return success(
        message="Student authentication successful.",
        authenticated=True,
        role="student",
        user=current_user().to_dict(),
    )


@auth_bp.route("/validate/mentor", methods=["GET"])
@roles_required("mentor", allowed_statuses=ONBOARDING_STATUSES)
def validate_mentor():
    return success(
        message="Mentor authentication successful.",
        authenticated=True,
        role="mentor",
        user=current_user().to_dict(),
    )
