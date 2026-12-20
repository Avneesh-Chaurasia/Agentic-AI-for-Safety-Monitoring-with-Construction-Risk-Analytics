from typing import Any
from uuid import uuid4

ALERT_PRIORITY = {
    "Critical": 1,
    "High": 2,
    "Medium": 3,
    "Low": 4,
}

def generate_alert(
    title: str,
    description: str,
    priority: str,
    recommendation: str,
    hazard: str | None = None,
) -> dict[str, Any]:

    return {
        "alert_id": uuid4().hex[:12],
        "title": title,
        "description": description,
        "priority": priority,
        "hazard": hazard,
        "recommendation": recommendation,
        "status": "Open",
        "human_review_required": True,
    }

def run_alert_generation_agent(
    safety_assessment: dict[str, Any],
    risk_assessment: dict[str, Any],
) -> dict[str, Any]:

    if not isinstance(safety_assessment, dict):
        raise ValueError("Safety assessment must be a dictionary.")

    if not isinstance(risk_assessment, dict):
        raise ValueError("Risk assessment must be a dictionary.")

    hazards = safety_assessment.get("hazards", [])

    if not isinstance(hazards, list):
        raise ValueError("Hazards must be a list.")

    for hazard in hazards:
        if not isinstance(hazard, dict):
            raise ValueError("Each hazard must be a dictionary.")

    risk_level = risk_assessment.get("risk_level")

    if not isinstance(risk_level, str):
        raise ValueError("Risk assessment must contain a valid risk level.")

    assessment_status = str(
        risk_assessment.get(
            "assessment_status",
            "Needs Review",
        )
    ).strip()

    alerts = []

    # -----------------------------------------------
    # 1. Handle inconclusive assessments
    # -----------------------------------------------

    if (assessment_status.lower() == "needs review" or risk_level.strip().lower() == "needs review"):
        alerts.append(
            generate_alert(
                title="Safety Assessment Requires Review",
                description=(
                    "The inspection could not establish a reliable "
                    "safety assessment."
                ),
                priority="Review Required",
                recommendation=(
                    "Review the original inspection image and "
                    "detection results before making safety decisions."
                ),
            )
        )

    else:

        # -----------------------------------------------
        # 2. Generate overall risk alert
        # -----------------------------------------------

        if risk_level not in ALERT_PRIORITY:
            raise ValueError(f"Unsupported risk level: {risk_level}")

        if risk_level in ("Critical", "High", "Medium"):

            alerts.append(
                generate_alert(
                    title=f"{risk_level} Construction Site Risk",
                    description=(
                        f"The inspection has an overall risk score of "
                        f"{risk_assessment.get('risk_score')}."
                    ),
                    priority=risk_level,
                    recommendation=(
                        "Review the risk assessment and implement "
                        "appropriate safety controls."
                    ),
                )
            )

        # -----------------------------------------------
        # 3. Generate individual hazard alerts
        # -----------------------------------------------

        for hazard in hazards:

            severity = str(
                hazard.get("severity", "Low")
            ).capitalize()

            if severity not in ALERT_PRIORITY:
                continue

            if severity not in ("Critical", "High", "Medium"):
                continue

            hazard_name = (
                hazard.get("hazard")
                or hazard.get("description")
                or hazard.get("class_name")
                or "Unspecified hazard"
            )

            recommendation = (
                hazard.get("recommendation")
                or hazard.get("recommended_action")
                or "Review this finding and implement appropriate controls."
            )

            alerts.append(
                generate_alert(
                    title=f"{severity} Hazard Detected",
                    description=f"Potential hazard identified: {hazard_name}.",
                    priority=severity,
                    recommendation=recommendation,
                    hazard=hazard_name,
                )
            )

    # -----------------------------------------------
    # 4. Sort alerts by priority
    # -----------------------------------------------

    alerts.sort(
        key=lambda alert: ALERT_PRIORITY.get(
            alert["priority"], 5
        )
    )

    return {
        "agent": "Alert Generation Agent",
        "status": "completed",
        "total_alerts": len(alerts),
        "alerts": alerts,
        "alert_summary": {
            "Critical": sum(
                a["priority"] == "Critical" for a in alerts
            ),
            "High": sum(
                a["priority"] == "High" for a in alerts
            ),
            "Medium": sum(
                a["priority"] == "Medium" for a in alerts
            ),
            "Low": sum(
                a["priority"] == "Low" for a in alerts
            ),
            "Review Required": sum(
                a["priority"] == "Review Required" for a in alerts
            ),
        },
        "human_review_required": True,
    }