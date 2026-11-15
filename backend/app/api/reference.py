"""Reference data endpoints used during onboarding and matching."""

from flask import request

from app.api import api_bp
from app.services.reference import VALID_CATEGORIES, list_reference
from app.utils.auth import roles_required
from app.utils.responses import error, success


def _serialize(category):
    values = list_reference(category)
    return [value.to_dict() for value in values]


@api_bp.route("/reference/skills", methods=["GET"])
@roles_required()
def reference_skills():
    skills = _serialize("skill")
    return success(data={"skills": skills}, count=len(skills))


@api_bp.route("/reference/interests", methods=["GET"])
@roles_required()
def reference_interests():
    category = request.args.get("category")

    if category:
        category = category.strip().lower()
        if category not in VALID_CATEGORIES:
            return error(
                "Unknown reference category.",
                400,
                allowed_categories=list(VALID_CATEGORIES),
            )
        values = _serialize(category)
        return success(data={"category": category, "values": values}, count=len(values))

    interests = _serialize("interest")
    domains = _serialize("domain")
    guidance_areas = _serialize("guidance_area")

    return success(
        data={
            "interests": interests,
            "domains": domains,
            "guidance_areas": guidance_areas,
        },
        count=len(interests) + len(domains) + len(guidance_areas),
    )


@api_bp.route("/reference/domains", methods=["GET"])
@roles_required()
def reference_domains():
    domains = _serialize("domain")
    return success(data={"domains": domains}, count=len(domains))


@api_bp.route("/reference/guidance-areas", methods=["GET"])
@roles_required()
def reference_guidance_areas():
    areas = _serialize("guidance_area")
    return success(data={"guidance_areas": areas}, count=len(areas))
