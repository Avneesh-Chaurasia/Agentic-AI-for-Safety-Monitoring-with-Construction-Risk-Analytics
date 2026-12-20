# backend/app/services/risk_engine.py
from typing import Any

# --------------------------------------------------
# RISK CONFIGURATION
# --------------------------------------------------
SEVERITY_WEIGHTS = {
    "Low": 10,
    "Medium": 20,
    "High": 35,
    "Critical": 50,
}

# --------------------------------------------------
# RISK LEVEL CLASSIFICATION
# --------------------------------------------------
def classify_risk(score: int) -> str:
    """
    Classify a numerical risk score.
    This is a prototype scoring system, not a certified
    construction safety assessment.
    """

    if score <= 20:
        return "Low"
    elif score <= 40:
        return "Medium"
    elif score <= 70:
        return "High"
    else:
        return "Critical"

# --------------------------------------------------
# RISK SCORE CALCULATION
# --------------------------------------------------
def calculate_risk(
    hazard_result: dict[str, Any],
) -> dict[str, Any]:
    """
    Calculate a rule-based risk score while preserving
    inconclusive hazard assessment statuses.
    """

    hazards = hazard_result.get("hazards", [])

    assessment_status = hazard_result.get(
        "assessment_status",
        "Needs Review",
    )

    severity_counts = {
        "Low": 0,
        "Medium": 0,
        "High": 0,
        "Critical": 0,
    }

    raw_score = 0

    for hazard in hazards:
        severity = str(
            hazard.get("severity", "Low")
        ).capitalize()

        if severity not in SEVERITY_WEIGHTS:
            severity = "Low"

        severity_counts[severity] += 1
        raw_score += SEVERITY_WEIGHTS[severity]

    risk_score = min(raw_score, 100)

    recommendations = list(
        hazard_result.get("recommendations", [])
    )

    # An empty hazard list must not automatically mean Low Risk.
    if assessment_status == "Needs Review":
        risk_level = "Needs Review"

        recommendations.append(
            "Review the original image and detection results. "
            "Do not interpret the absence of identified hazards "
            "as confirmation that the site is safe."
        )

    else:
        risk_level = classify_risk(risk_score)

        if risk_level == "Critical":
            recommendations.append(
                "Promptly assess the findings and implement "
                "appropriate controls. A qualified safety "
                "professional should determine the necessary actions."
            )

        elif risk_level == "High":
            recommendations.append(
                "Prioritize the significant findings and verify "
                "that suitable controls are in place."
            )

        elif risk_level == "Medium":
            recommendations.append(
                "Review the identified concerns and implement "
                "appropriate protective measures."
            )

        else:
            recommendations.append(
                "Continue routine safety inspections and maintain "
                "appropriate protective measures."
            )

    # Remove duplicate recommendations while preserving order.
    recommendations = list(dict.fromkeys(recommendations))

    return {
        "risk_score": risk_score,
        "risk_level": risk_level,
        "total_hazards": len(hazards),
        "severity_counts": severity_counts,
        "recommendations": recommendations,
        "assessment_status": assessment_status,
        "scoring_method": "rule_based",
        "human_review_required": True,
    }