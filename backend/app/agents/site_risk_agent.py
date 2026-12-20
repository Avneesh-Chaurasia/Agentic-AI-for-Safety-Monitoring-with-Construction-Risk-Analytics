from typing import Any

SEVERITY_PRIORITY = {
    "Critical": 4,
    "High": 3,
    "Medium": 2,
    "Low": 1,
}

def run_site_risk_agent(
    hazard_result: dict[str, Any],
    risk_result: dict[str, Any],
) -> dict[str, Any]:
    """
    Generate a prioritized construction site safety review.

    Inputs:
        hazard_result: Output from hazard_detection.py
        risk_result: Output from risk_engine.py

    Returns:
        Site-level safety summary, prioritized hazards,
        recommendations, and corrective action plan.

    Note:
        This is a rule-based assessment and requires
        verification by a qualified safety professional.
    """

    # --------------------------------------------------
    # 1. INPUT VALIDATION
    # --------------------------------------------------

    if not isinstance(hazard_result, dict):
        raise TypeError("hazard_result must be a dictionary.")

    if not isinstance(risk_result, dict):
        raise TypeError("risk_result must be a dictionary.")

    hazards = hazard_result.get("hazards", [])

    if not isinstance(hazards, list):
        raise TypeError("hazards must be a list.")

    if not all(isinstance(item, dict) for item in hazards):
        raise TypeError("Each hazard must be a dictionary.")

    risk_score = risk_result.get("risk_score", 0)
    risk_level = risk_result.get("risk_level", "Needs Review")

    assessment_status = hazard_result.get(
        "assessment_status",
        "Needs Review",
    )

    # --------------------------------------------------
    # 2. PRIORITIZE HAZARDS
    # --------------------------------------------------

    prioritized_hazards = sorted(
        hazards,
        key=lambda hazard: SEVERITY_PRIORITY.get(
            str(hazard.get("severity", "Low")).capitalize(),
            1,
        ),
        reverse=True,
    )

    # --------------------------------------------------
    # 3. COMBINE RECOMMENDATIONS
    # --------------------------------------------------

    hazard_recommendations = hazard_result.get(
        "recommendations", []
    )

    risk_recommendations = risk_result.get(
        "recommendations", []
    )

    if not isinstance(hazard_recommendations, list):
        hazard_recommendations = []

    if not isinstance(risk_recommendations, list):
        risk_recommendations = []

    recommendations = list(
        dict.fromkeys(
            hazard_recommendations + risk_recommendations
        )
    )

    # --------------------------------------------------
    # 4. GENERATE SITE SAFETY SUMMARY
    # --------------------------------------------------

    needs_review = (
        assessment_status == "Needs Review"
        or str(risk_level).lower() == "needs review"
    )

    if needs_review:
        summary = (
            "The site inspection is inconclusive. The available "
            "detection results do not establish the site's safety "
            "conditions. Review the original image and verify the "
            "potential safety concerns before making decisions."
        )

    else:
        summary = (
            f"The inspection identified {len(hazards)} potential "
            f"safety finding(s). The calculated risk score is "
            f"{risk_score}/100, with a risk level of {risk_level}. "
            "A qualified safety professional should verify the "
            "findings and recommended controls."
        )

    # --------------------------------------------------
    # 5. GENERATE CORRECTIVE ACTION PLAN
    # --------------------------------------------------

    action_plan = []

    if needs_review:

        action_plan.append(
            {
                "priority": "High",
                "action": (
                    "Manually review the original construction-site "
                    "image and verify the detection results."
                ),
                "status": "Pending Review",
            }
        )

    else:

        for index, hazard in enumerate(
            prioritized_hazards,
            start=1,
        ):

            severity = str(
                hazard.get("severity", "Low")
            ).capitalize()

            action_plan.append(
                {
                    "action_id": index,
                    "priority": severity,
                    "hazard": hazard.get(
                        "hazard",
                        "Unspecified Safety Finding",
                    ),
                    "description": hazard.get(
                        "description",
                        "Review the identified safety finding.",
                    ),
                    "action": hazard.get(
                        "recommendation",
                        "Review and verify the finding.",
                    ),
                    "status": "Pending Review",
                }
            )

    # --------------------------------------------------
    # 6. FINAL SITE RISK ASSESSMENT
    # --------------------------------------------------

    return {
        "agent_name": "Site Risk Agent",
        "status": "completed",
        "assessment_type": "rule_based",

        "summary": summary,

        "risk_score": risk_score,
        "risk_level": risk_level,
        "assessment_status": assessment_status,

        "total_hazards": len(hazards),
        "prioritized_hazards": prioritized_hazards,

        "recommendations": recommendations,
        "action_plan": action_plan,

        "requires_human_review": True,
    }
