
# backend/app/agents/insurance_agent.py

from typing import Any


# --------------------------------------------------
# INSURANCE RISK CONFIGURATION
# --------------------------------------------------

INSURANCE_RISK_MAPPING = {
    "PPE Violation": {
        "insurance_category": "Workers' Compensation",
        "exposure": "Potential worker injury exposure due to PPE concerns.",
        "recommendation": (
            "Review worker safety controls and applicable "
            "workers' compensation insurance arrangements."
        ),
    },
    "Site Observation": {
        "insurance_category": "Plant and Equipment Insurance",
        "exposure": (
            "Construction machinery or vehicle activity may "
            "require additional risk review."
        ),
        "recommendation": (
            "Review equipment safety procedures and applicable "
            "plant and machinery insurance arrangements."
        ),
    },
}


# --------------------------------------------------
# HELPER FUNCTIONS
# --------------------------------------------------

def get_risk_priority(risk_level: Any) -> str:
    """Determine insurance review priority from overall risk."""

    risk_level = str(risk_level or "").strip().lower()

    priority_mapping = {
        "critical": "Critical",
        "high": "High",
        "medium": "Medium",
        "low": "Low",
        "needs review": "High",
    }

    return priority_mapping.get(risk_level, "High")


# --------------------------------------------------
# INSURANCE AGENT
# --------------------------------------------------

def run_insurance_agent(
    safety_assessment: dict[str, Any],
    project_details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Identify potential insurance-related exposures
    from construction safety inspection findings.

    This agent does not verify insurance coverage,
    policy validity, premiums, or claim eligibility.
    """

    # --------------------------------------------------
    # 1. INPUT VALIDATION
    # --------------------------------------------------

    if not isinstance(safety_assessment, dict):
        raise TypeError(
            "safety_assessment must be a dictionary."
        )

    if project_details is None:
        project_details = {}

    if not isinstance(project_details, dict):
        raise TypeError(
            "project_details must be a dictionary."
        )

    hazards = safety_assessment.get("hazards", [])

    if not isinstance(hazards, list):
        raise TypeError(
            "hazards must be a list."
        )

    if not all(isinstance(item, dict) for item in hazards):
        raise TypeError(
            "Each hazard must be a dictionary."
        )

    # --------------------------------------------------
    # 2. EXTRACT RISK INFORMATION
    # --------------------------------------------------

    risk_level = safety_assessment.get(
        "risk_level",
        "Needs Review",
    )

    risk_score = safety_assessment.get(
        "risk_score",
        0,
    )

    review_priority = get_risk_priority(risk_level)

    # --------------------------------------------------
    # 3. IDENTIFY INSURANCE EXPOSURES
    # --------------------------------------------------

    insurance_exposures = []
    recommendations = []

    seen_categories = set()

    for hazard in hazards:

        category = str(
            hazard.get("category", "")
        ).strip()

        insurance_info = INSURANCE_RISK_MAPPING.get(category)

        if not insurance_info:
            continue

        insurance_category = insurance_info["insurance_category"]

        if insurance_category in seen_categories:
            continue

        seen_categories.add(insurance_category)

        insurance_exposures.append({
            "insurance_category": insurance_category,
            "related_hazard": hazard.get("hazard", "Unknown"),
            "severity": hazard.get("severity", "Unknown"),
            "exposure": insurance_info["exposure"],
            "review_priority": review_priority,
            "verification_required": True,
        })

        recommendations.append(
            insurance_info["recommendation"]
        )

    # --------------------------------------------------
    # 4. GENERAL RISK REVIEW
    # --------------------------------------------------

    if risk_level == "Needs Review":
        recommendations.append(
            "Complete a manual safety assessment before "
            "drawing insurance-related conclusions."
        )

    elif risk_level in ["High", "Critical"]:
        recommendations.append(
            "Prioritize a review of relevant insurance policies, "
            "site safety controls, and risk-management records."
        )

    if not insurance_exposures:
        recommendations.append(
            "No insurance exposure could be identified from "
            "the available findings. This does not establish "
            "that the project has no insurance-related risks."
        )

    # --------------------------------------------------
    # 5. PROJECT INFORMATION
    # --------------------------------------------------

    project_name = project_details.get("name")
    project_code = project_details.get("project_code")

    # --------------------------------------------------
    # 6. FINAL INSURANCE ASSESSMENT
    # --------------------------------------------------

    return {
        "agent": "Insurance Agent",
        "status": "completed",
        "assessment_type": "rule_based",

        "project_name": project_name,
        "project_code": project_code,

        "risk_score": risk_score,
        "risk_level": risk_level,
        "review_priority": review_priority,

        "total_exposures": len(insurance_exposures),
        "insurance_exposures": insurance_exposures,

        "recommendations": list(dict.fromkeys(recommendations)),

        "policy_verification_required": True,
        "human_review_required": True,

        "coverage_verified": False,
        "claim_eligibility_verified": False,
    }
