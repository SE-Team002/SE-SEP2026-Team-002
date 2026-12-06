
"""
Authentication API endpoints.
Handles registration, login and JWT authentication
for Student and Mentor.
"""

import re
import secrets
import uuid

from flask import Blueprint, current_app, request, jsonify
from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)
from sqlalchemy.exc import IntegrityError

from flask_jwt_extended import (
    jwt_required,
    get_jwt_identity,
    create_access_token,
    create_refresh_token
)

from app.extensions import db
from app.models.user import User
from app.services.profiles import user_completeness
from app.services.google_auth import GoogleTokenError, verify_google_id_token
from app.utils.audit import record_audit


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

        # Verify account status
        if status != "active":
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

        return jsonify({
            "success": True,
            "message": "Login successful.",
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "Bearer",
            "user": user.to_dict()
        }), 200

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

        if allowed_domain and (
            not domain_matches(email_domain, allowed_domain)
            or not domain_matches(hosted_domain, allowed_domain)
        ):
            return jsonify({
                "success": False,
                "message": f"Only verified {allowed_domain} Google accounts are allowed."
            }), 403

        user = User.query.filter_by(email=email).first()
        is_new_user = False

        if not user:
            display_name = str(claims.get("name") or email.split("@")[0]).strip()[:150]
            user = User(
                email=email,
                password_hash=generate_password_hash(secrets.token_urlsafe(32)),
                display_name=display_name,
                role=role,
                account_status="active",
            )
            db.session.add(user)
            db.session.flush()
            is_new_user = True

        role = get_enum_value(user.role)
        status = get_enum_value(user.account_status)

        if role not in ["student", "mentor", "admin"]:
            return jsonify({
                "success": False,
                "message": "This account does not have platform access."
            }), 403

        if status != "active":
            return jsonify({
                "success": False,
                "message": "Your account is not active.",
                "account_status": status
            }), 403

        access_token = create_access_token(
            identity=str(user.id),
            additional_claims={
                "role": role,
                "email": user.email,
                "provider": "google",
            }
        )
        refresh_token = create_refresh_token(identity=str(user.id))

        record_audit(
            "auth.google_register" if is_new_user else "auth.google_login",
            actor=user,
            entity_type="user",
            entity_id=user.id,
            details={"role": role, "email": email},
        )
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Google authentication successful.",
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "Bearer",
            "user": user.to_dict(),
            "is_new_user": is_new_user,
        }), 200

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

        if status != "active":
            return jsonify({
                "success": False,
                "message": "Account is not active."
            }), 403

        role = get_enum_value(user.role)

        if role not in ["student", "mentor", "admin"]:
            return jsonify({
                "success": False,
                "message": "Account role is not permitted."
            }), 403

        new_access_token = create_access_token(
            identity=str(user.id),
            additional_claims={
                "role": role,
                "email": user.email
            }
        )

        return jsonify({
            "success": True,
            "access_token": new_access_token,
            "token_type": "Bearer"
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
# COMMON AUTHENTICATION VALIDATION HELPER
# ==========================================================

def get_authenticated_user():

    user_id = get_jwt_identity()

    try:
        user_uuid = uuid.UUID(str(user_id))
    except (ValueError, TypeError, AttributeError):
        return None, (
            jsonify({
                "success": False,
                "authenticated": False,
                "message": "Invalid user identity."
            }),
            401
        )

    user = db.session.get(User, user_uuid)

    if not user:
        return None, (
            jsonify({
                "success": False,
                "authenticated": False,
                "message": "User account not found."
            }),
            401
        )

    role = get_enum_value(user.role)
    status = get_enum_value(user.account_status)

    if role not in ["student", "mentor", "admin"]:
        return None, (
            jsonify({
                "success": False,
                "authenticated": False,
                "message": "This account role is not permitted."
            }),
            403
        )

    if status != "active":
        return None, (
            jsonify({
                "success": False,
                "authenticated": False,
                "message": "Account is not active.",
                "account_status": status
            }),
            403
        )

    return {
        "user": user,
        "role": role
    }, None


# ==========================================================
# VALIDATE STUDENT OR MENTOR
# GET /api/auth/validate
# ==========================================================

@auth_bp.route("/validate", methods=["GET"])
@jwt_required()
def validate_user():

    result, error = get_authenticated_user()

    if error:
        return error

    return jsonify({
        "success": True,
        "authenticated": True,
        "message": "Authentication successful.",
        "role": result["role"],
        "user": result["user"].to_dict()
    }), 200


# ==========================================================
# CURRENT USER
# GET /api/auth/me
# ==========================================================

@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def current_user_profile():

    result, error = get_authenticated_user()

    if error:
        return error

    user = result["user"]
    role = result["role"]

    return jsonify({
        "success": True,
        "user": user.to_dict(),
        "role": role,
        "permissions": ROLE_PERMISSIONS.get(role, []),
        "onboarding": user_completeness(user),
    }), 200


# ==========================================================
# VALIDATE STUDENT
# GET /api/auth/validate/student
# ==========================================================

@auth_bp.route("/validate/student", methods=["GET"])
@jwt_required()
def validate_student():

    result, error = get_authenticated_user()

    if error:
        return error

    if result["role"] != "student":
        return jsonify({
            "success": False,
            "authenticated": False,
            "message": "Student access only.",
            "actual_role": result["role"]
        }), 403

    return jsonify({
        "success": True,
        "authenticated": True,
        "role": "student",
        "message": "Student authentication successful.",
        "user": result["user"].to_dict()
    }), 200


# ==========================================================
# VALIDATE MENTOR
# GET /api/auth/validate/mentor
# ==========================================================

@auth_bp.route("/validate/mentor", methods=["GET"])
@jwt_required()
def validate_mentor():

    result, error = get_authenticated_user()

    if error:
        return error

    if result["role"] != "mentor":
        return jsonify({
            "success": False,
            "authenticated": False,
            "message": "Mentor access only.",
            "actual_role": result["role"]
        }), 403

    return jsonify({
        "success": True,
        "authenticated": True,
        "role": "mentor",
        "message": "Mentor authentication successful.",
        "user": result["user"].to_dict()
    }), 200
