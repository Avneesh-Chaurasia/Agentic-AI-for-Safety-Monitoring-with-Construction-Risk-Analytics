from typing import Any

from app.services.risk_engine import calculate_risk


def run_risk_assessment_agent(
    hazard_analysis: dict[str, Any],
) -> dict[str, Any]:
    """
    Assess construction-site risk using the existing
    rule-based risk engine.

    Input:
        hazard_analysis: Output from the hazard detection component.

    Returns:
        Structured risk assessment.
    """

    # -----------------------------------------------
    # 1. Validate input
    # -----------------------------------------------

    if not isinstance(hazard_analysis, dict):
        raise ValueError("Hazard analysis must be a dictionary.")

    hazards = hazard_analysis.get("hazards")

    if not isinstance(hazards, list):
        raise ValueError("Hazard analysis must contain a hazards list.")

    for index, hazard in enumerate(hazards):
        if not isinstance(hazard, dict):
            raise ValueError(
                f"Hazard at index {index} must be a dictionary."
            )

    # -----------------------------------------------
    # 2. Validate recommendations
    # -----------------------------------------------

    recommendations = hazard_analysis.get("recommendations", [])

    if not isinstance(recommendations, list):
        raise ValueError("Hazard recommendations must be a list.")

    # -----------------------------------------------
    # 3. Run existing risk engine
    # -----------------------------------------------

    risk_result = calculate_risk(hazard_analysis)

    if not isinstance(risk_result, dict):
        raise ValueError("Risk engine returned an invalid result.")

    required_fields = [
        "risk_score",
        "risk_level",
        "total_hazards",
        "severity_counts",
        "recommendations",
        "assessment_status",
        "scoring_method",
        "human_review_required",
    ]

    for field in required_fields:
        if field not in risk_result:
            raise ValueError(
                f"Risk engine output is missing '{field}'."
            )

    # -----------------------------------------------
    # 4. Prepare agent output
    # -----------------------------------------------

    return {
        "agent": "Risk Assessment Agent",
        "status": "completed",

        "risk_score": risk_result["risk_score"],
        "risk_level": risk_result["risk_level"],

        "total_hazards": risk_result["total_hazards"],
        "severity_counts": risk_result["severity_counts"],

        "assessment_status": risk_result["assessment_status"],
        "scoring_method": risk_result["scoring_method"],

        "recommendations": risk_result["recommendations"],

        "human_review_required": risk_result[
            "human_review_required"
        ],
    }