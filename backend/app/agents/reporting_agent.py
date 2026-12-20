from typing import Any
from datetime import datetime, timezone
from uuid import uuid4
from pathlib import Path

# ==================================================
# HELPER FUNCTIONS
# ==================================================
def validate_optional_result(
    result: dict[str, Any] | None,
    field_name: str,
) -> dict[str, Any]:
    if result is None:
        return {}

    if not isinstance(result, dict):
        raise TypeError(
            f"{field_name} must be a dictionary or None."
        )

    return result

def normalize_agents(agents: list[str] | None) -> list[str]:
    if not isinstance(agents, list):
        return []

    return list(dict.fromkeys(
        agent.strip().lower()
        for agent in agents
        if isinstance(agent, str) and agent.strip()
    ))

def collect_recommendations(
    *sources: dict[str, Any],
) -> list[str]:
    """Collect unique recommendations from available agent results."""
    recommendations = []
    for source in sources:
        if not isinstance(source, dict):
            continue

        items = source.get("recommendations", [])
        if not isinstance(items, list):
            continue

        for item in items:
            if isinstance(item, str) and item.strip():
                if item not in recommendations:
                    recommendations.append(item)
    return recommendations

def resolve_image_path(
    image_reference: str | None,
    storage_dir: str | None,
) -> Path | None:
    """
    Resolve an image reference to its actual filesystem path.
    Supports:
    - Absolute image paths
    - Image filenames
    - Relative paths
    """
    if not image_reference or not isinstance(image_reference, str):
        return None

    reference = Path(image_reference)
    # Already an absolute filesystem path
    if reference.is_absolute():
        return reference

    candidates = []
    if storage_dir:
        storage_path = Path(storage_dir)
        candidates.append(storage_path / reference)

    # Also check the path relative to the current working directory
    candidates.append(reference)
    for candidate in candidates:
        if candidate.is_file():
            return candidate.resolve()

    # Return the expected storage location even if it doesn't exist.
    if storage_dir:
        return (Path(storage_dir) / reference).resolve()

    return None

# ==================================================
# REPORTING AGENT
# ==================================================
def run_reporting_agent(
    inspection_data: dict[str, Any],
    detection_result: dict[str, Any] | None = None,
    safety_assessment: dict[str, Any] | None = None,
    risk_assessment: dict[str, Any] | None = None,
    compliance_assessment: dict[str, Any] | None = None,
    insurance_assessment: dict[str, Any] | None = None,
    alert_result: dict[str, Any] | None = None,
    site_risk_result: dict[str, Any] | None = None,
    safety_recommendation_result: dict[str, Any] | None = None,
    selected_agents: list[str] | None = None,
    executed_agents: list[str] | None = None,
    execution_mode: str = "all",
    execution_plan: list[str] | None = None,
    hazard_analysis: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Generate an execution-aware construction safety report.

    Common information:
        - Inspection overview
        - Detection findings, if executed
        - Hazard analysis, if executed

    Conditional information:
        - Safety
        - Risk Assessment
        - Compliance
        - Insurance
        - Safety Recommendations
        - Alerts
        - Site Risk Action Plan

    Only executed and successfully returned results are included.

    Reporting Agent executes after the other workflow nodes.
    """

    # ==================================================
    # 1. INPUT VALIDATION AND RESULT TRACKING
    # ==================================================

    if not isinstance(inspection_data, dict):
        raise TypeError(
            "inspection_data must be a dictionary."
        )

    # Support both existing safety_assessment and hazard_analysis
    # state fields. safety_assessment takes precedence if supplied.
    hazard_result = (
        safety_assessment
        if safety_assessment is not None
        else hazard_analysis
    )

    recommendation_result = (
        safety_recommendation_result
        if safety_recommendation_result is not None
        else site_risk_result
    )

    # Capture original availability BEFORE normalizing None to {}.
    result_provided = {
        "detection": detection_result is not None,
        "hazard_analysis": hazard_result is not None,
        "risk_assessment": risk_assessment is not None,
        "safety_recommendations": recommendation_result is not None,
        "compliance": compliance_assessment is not None,
        "insurance": insurance_assessment is not None,
        "alerts": alert_result is not None,
    }

    # Validate and normalize optional results.
    detection_result = validate_optional_result(
        detection_result, "detection_result"
    )

    hazard_result = validate_optional_result(
        hazard_result, "hazard_analysis / safety_assessment"
    )

    risk_assessment = validate_optional_result(
        risk_assessment, "risk_assessment"
    )

    compliance_assessment = validate_optional_result(
        compliance_assessment, "compliance_assessment"
    )

    insurance_assessment = validate_optional_result(
        insurance_assessment, "insurance_assessment"
    )

    alert_result = validate_optional_result(
        alert_result, "alert_result"
    )

    site_risk_result = validate_optional_result(
        site_risk_result, "site_risk_result"
    )

    safety_recommendation_result = validate_optional_result(
        recommendation_result,
        "safety_recommendation_result / site_risk_result",
    )

    site_risk_result = safety_recommendation_result

    # ==================================================
    # 2. EXECUTION METADATA
    # ==================================================

    selected_agents_were_provided = selected_agents is not None

    requested_frontend_agents = normalize_agents(selected_agents)

    selected_node_map = {
        "safety": "hazard_analysis_agent",
        "risk_assessment": "risk_assessment_agent",
        "compliance": "compliance_agent",
        "insurance": "insurance_agent",
    }

    invalid_selections = (
        set(requested_frontend_agents)
        - set(selected_node_map)
    )

    if invalid_selections:
        raise ValueError(
            "Invalid selected agents: "
            + ", ".join(sorted(invalid_selections))
        )

    # --------------------------------------------------
    # Determine actual executed nodes.
    # --------------------------------------------------

    if executed_agents is None:

        # Backward compatibility:
        # Infer execution from results supplied to this function.
        executed_nodes = set()

        inferred_nodes = {
            "detection": "detection_agent",
            "hazard_analysis": "hazard_analysis_agent",
            "risk_assessment": "risk_assessment_agent",
            "safety_recommendations": "safety_recommendation_agent",
            "compliance": "compliance_agent",
            "insurance": "insurance_agent",
            "alerts": "alert_generation_agent",
        }

        for source_name, node_name in inferred_nodes.items():
            if result_provided[source_name]:
                executed_nodes.add(node_name)

    else:
        executed_nodes = set(
            normalize_agents(executed_agents)
        )

    # Reporting is added for report metadata only.
    executed_nodes.add("reporting_agent")

    # --------------------------------------------------
    # Determine expected nodes.
    # --------------------------------------------------

    if execution_plan is not None:
        expected_nodes = set(
            normalize_agents(execution_plan)
        )
    else:
        # Backward compatibility when execution_plan
        # is not supplied by the caller.
        expected_nodes = set(executed_nodes)

    # Actual execution is always included.
    expected_nodes.update(executed_nodes)

    expected_nodes.discard("reporting_agent")

    # --------------------------------------------------
    # Determine selected and executed frontend agents.
    # --------------------------------------------------

    if not selected_agents_were_provided:

        requested_frontend_agents = [
            agent
            for agent, node in selected_node_map.items()
            if node in executed_nodes
        ]

    active_frontend_agents = [
        agent
        for agent in requested_frontend_agents
        if selected_node_map[agent] in executed_nodes
    ]

    # ==================================================
    # 3. SOURCE REGISTRY
    # ==================================================

    source_registry = {
        "detection": {
            "node": "detection_agent",
            "result": detection_result,
        },
        "hazard_analysis": {
            "node": "hazard_analysis_agent",
            "result": hazard_result,
        },
        "risk_assessment": {
            "node": "risk_assessment_agent",
            "result": risk_assessment,
        },
        "safety_recommendations": {
            "node": "safety_recommendation_agent",
            "result": safety_recommendation_result,
        },
        "compliance": {
            "node": "compliance_agent",
            "result": compliance_assessment,
        },
        "insurance": {
            "node": "insurance_agent",
            "result": insurance_assessment,
        },
        "alerts": {
            "node": "alert_generation_agent",
            "result": alert_result,
        },
    }

    # ==================================================
    # 4. SOURCE STATUS
    # ==================================================

    source_status = {}

    for name, source in source_registry.items():

        node_name = source["node"]

        node_executed = node_name in executed_nodes
        node_expected = node_name in expected_nodes

        result_available = result_provided[name]

        if node_executed and result_available:

            source_status[name] = "available"

        elif node_executed:

            source_status[name] = "result_missing"

        elif node_expected:

            source_status[name] = "execution_missing"

        else:

            source_status[name] = "not_executed"

    available_sources = sum(
        status == "available"
        for status in source_status.values()
    )

    executed_source_count = sum(
        status in {"available", "result_missing"}
        for status in source_status.values()
    )

    expected_source_count = sum(
        status != "not_executed"
        for status in source_status.values()
    )

    missing_sources = [
        name
        for name, status in source_status.items()
        if status in {"result_missing", "execution_missing"}
    ]

    # ==================================================
    # 5. COMMON INSPECTION INFORMATION AND IMAGE HANDLING
    # ==================================================

    inspection_id = inspection_data.get("inspection_id")

    storage_dir = inspection_data.get("storage_dir")

    # Resolve original image
    original_image_path = resolve_image_path(
        inspection_data.get("original_image"),
        storage_dir,
    )

    # Resolve annotated image
    annotated_image_path = resolve_image_path(
        inspection_data.get("annotated_image"),
        storage_dir,
    )

    # Resolve PPE annotated image
    ppe_image_path = resolve_image_path(
        inspection_data.get("ppe_image"),
        storage_dir,
    )

    # Check whether the actual files exist
    original_image_exists = (
        original_image_path is not None
        and original_image_path.is_file()
    )

    annotated_image_exists = (
        annotated_image_path is not None
        and annotated_image_path.is_file()
    )

    ppe_image_exists = (
        ppe_image_path is not None
        and ppe_image_path.is_file()
    )

    image_urls = {
        "original_image": (
            f"/api/inspections/{inspection_id}/image/original"
            if inspection_id is not None and original_image_exists
            else None
        ),

        "annotated_image": (
            f"/api/inspections/{inspection_id}/image/annotated"
            if inspection_id is not None and annotated_image_exists
            else None
        ),

        "ppe_image": (
            f"/api/inspections/{inspection_id}/image/ppe"
            if inspection_id is not None and ppe_image_exists
            else None
        ),
    }

    # Store image availability separately for debugging and frontend use.
    image_status = {
        "original_image_available": original_image_exists,
        "annotated_image_available": annotated_image_exists,
        "ppe_image_available": ppe_image_exists,
    }

    inspection_overview = {
        "inspection_id": inspection_id,
        "inspection_name": inspection_data.get("inspection_name"),
        "inspection_date": inspection_data.get("inspection_date"),

        "project_id": inspection_data.get("project_id"),
        "project_name": inspection_data.get("project_name"),
        "project_code": inspection_data.get("project_code"),

        "location": inspection_data.get("location"),
        "notes": inspection_data.get("notes"),

        # API URLs for frontend image display
        "original_image": image_urls["original_image"],
        "annotated_image": image_urls["annotated_image"],
        "ppe_image": image_urls["ppe_image"],

        # Explicit image availability
        "image_status": image_status,
    }

    # ==================================================
    # 6. DYNAMIC REPORT SECTIONS
    # ==================================================

    sections = {}

    # --------------------------------------------------
    # DETECTION SECTION
    # --------------------------------------------------

    if source_status["detection"] == "available":

        detections = detection_result.get("detections", [])

        if not isinstance(detections, list):
            detections = []

        detection_summary = {
            "total_detections": detection_result.get(
                "total_detections",
                len(detections),
            ),
            "detections": detections,
        }

        specialist_detections = detection_result.get(
            "specialist_ppe_detections", []
        )

        if isinstance(specialist_detections, list):
            detection_summary["specialist_ppe_detections"] = (
                specialist_detections
            )

        sections["detection_summary"] = detection_summary

    # --------------------------------------------------
    # HAZARD ANALYSIS / SAFETY SECTION
    # --------------------------------------------------
    if ("safety" in active_frontend_agents and source_status["hazard_analysis"] == "available"):
        hazards = hazard_result.get("hazards", [])
        if not isinstance(hazards, list):
            hazards = []

        
        sections["safety_summary"] = {
            "agent": hazard_result.get(
                "agent", "Safety Agent"
            ),
            "status": hazard_result.get(
                "status", "result_available"
            ),

            "total_hazards": hazard_result.get(
                "total_hazards", len(hazards)
            ),
            "hazards": hazards,

            # Image-wise consolidated findings
            "image_assessments": hazard_result.get(
                "image_assessments", []
            ),
            "overall_summary": hazard_result.get(
                "overall_summary", {}
            ),
            "ppe_violation_counts": hazard_result.get(
                "ppe_violation_counts", {}
            ),
            "corrective_actions_by_image": hazard_result.get(
                "corrective_actions_by_image", []
            ),

            "severity_counts": hazard_result.get(
                "severity_counts", {}
            ),
            "assessment_status": hazard_result.get(
                "assessment_status", "Needs Review"
            ),
            "assessment_message": hazard_result.get(
                "assessment_message"
            ),
            "human_review_required": hazard_result.get(
                "human_review_required", True
            ),

            # Worker verification information
            "workers_detected": hazard_result.get(
                "workers_detected"
            ),
            "workers_with_violations": hazard_result.get(
                "workers_with_violations"
            ),
            "workers_without_detected_violations": hazard_result.get(
                "workers_without_detected_violations"
            ),
            "unverified_violation_detections": hazard_result.get(
                "unverified_violation_detections", 0
            ),
            "worker_count_fully_verified": hazard_result.get(
                "worker_count_fully_verified", False
            ),
        }

    # --------------------------------------------------
    # RISK ASSESSMENT SECTION
    # --------------------------------------------------

    if (
        "risk_assessment" in active_frontend_agents
        and source_status["risk_assessment"] == "available"
    ):

        sections["risk_assessment"] = {
            "risk_score": risk_assessment.get("risk_score"),
            "risk_level": risk_assessment.get("risk_level"),
            "risk_priority": risk_assessment.get(
                "risk_priority",
                risk_assessment.get("priority"),
            ),
            "scoring_method": risk_assessment.get(
                "scoring_method"
            ),
            "recommendations": risk_assessment.get(
                "recommendations", []
            ),
        }

    # --------------------------------------------------
    # SAFETY RECOMMENDATIONS SECTION
    # --------------------------------------------------
    if ("safety" in active_frontend_agents and source_status["safety_recommendations"] == "available"):
        sections["safety_recommendations"] = {
            "recommendations": safety_recommendation_result.get(
                "recommendations", []
            ),
            "priority_actions": safety_recommendation_result.get(
                "priority_actions",
                safety_recommendation_result.get("action_plan", [])
            ),
            "status": safety_recommendation_result.get(
                "status", "available"
            ),
        }

    # --------------------------------------------------
    # COMPLIANCE SECTION
    # --------------------------------------------------

    if (
        "compliance" in active_frontend_agents
        and source_status["compliance"] == "available"
    ):

        sections["compliance_assessment"] = {
            "total_requirements": compliance_assessment.get(
                "total_requirements", 0
            ),
            "potential_issues": compliance_assessment.get(
                "potential_issues", 0
            ),
            "insufficient_evidence": compliance_assessment.get(
                "insufficient_evidence", 0
            ),
            "evaluated_requirements": compliance_assessment.get(
                "evaluated_requirements", []
            ),
            "recommendations": compliance_assessment.get(
                "recommendations", []
            ),
        }

    # --------------------------------------------------
    # INSURANCE SECTION
    # --------------------------------------------------

    if (
        "insurance" in active_frontend_agents
        and source_status["insurance"] == "available"
    ):

        sections["insurance_assessment"] = {
            "total_exposures": insurance_assessment.get(
                "total_exposures", 0
            ),
            "insurance_exposures": insurance_assessment.get(
                "insurance_exposures", []
            ),
            "review_priority": insurance_assessment.get(
                "review_priority"
            ),
            "recommendations": insurance_assessment.get(
                "recommendations", []
            ),
            "coverage_verified": insurance_assessment.get(
                "coverage_verified", False
            ),
            "claim_eligibility_verified": insurance_assessment.get(
                "claim_eligibility_verified", False
            ),
        }

    # --------------------------------------------------
    # ALERT GENERATION SECTION
    # --------------------------------------------------

    if source_status["alerts"] == "available":

        alerts = alert_result.get("alerts", [])

        if not isinstance(alerts, list):
            alerts = []

        sections["alert_summary"] = {
            "total_alerts": alert_result.get(
                "total_alerts", len(alerts)
            ),
            "alerts": alerts,
            "status": alert_result.get(
                "status", "result_available"
            ),
        }

    # --------------------------------------------------
    # SITE RISK / ACTION PLAN SECTION
    # --------------------------------------------------
    if ("safety" in active_frontend_agents and source_status["safety_recommendations"] == "available"):
        action_plan = safety_recommendation_result.get(
            "action_plan", []
        )

        if not isinstance(action_plan, list):
            action_plan = []

        sections["site_risk_summary"] = {
            "summary": safety_recommendation_result.get("summary"),
            "prioritized_hazards": safety_recommendation_result.get(
                "prioritized_hazards", []
            ),
            "action_plan": action_plan,
            "requires_human_review": safety_recommendation_result.get(
                "requires_human_review", True
            ),
        }

    # ==================================================
    # 7. CONSOLIDATED RECOMMENDATIONS
    # ==================================================

    recommendation_sources = []

    if (
        "safety" in active_frontend_agents
        and source_status["hazard_analysis"] == "available"
    ):
        recommendation_sources.append(hazard_result)

    if (
        "risk_assessment" in active_frontend_agents
        and source_status["risk_assessment"] == "available"
    ):
        recommendation_sources.append(risk_assessment)

    if (
        "compliance" in active_frontend_agents
        and source_status["compliance"] == "available"
    ):
        recommendation_sources.append(compliance_assessment)

    if (
        "insurance" in active_frontend_agents
        and source_status["insurance"] == "available"
    ):
        recommendation_sources.append(insurance_assessment)

    if "safety_recommendations" in sections:
        recommendation_sources.append(
            safety_recommendation_result
        )

    if "site_risk_summary" in sections:
        recommendation_sources.append(site_risk_result)

    recommendations = collect_recommendations(
        *recommendation_sources
    )

    # ==================================================
    # 8. EXECUTION SUMMARY
    # ==================================================

    execution_summary = {
        "execution_mode": execution_mode,

        "selected_agents": requested_frontend_agents,

        "executed_frontend_agents": active_frontend_agents,

        "expected_agents": sorted(expected_nodes),

        "executed_agents": sorted(executed_nodes),

        "reporting_agent_executed": True,

        "included_sections": list(sections.keys()),

        "source_status": source_status,

        "available_sources": available_sources,

        "executed_sources": executed_source_count,

        "expected_sources": expected_source_count,

        "total_sources": len(source_registry),

        "missing_sources": missing_sources,
    }

    # ==================================================
    # 9. REPORT STATUS
    # ==================================================

    report_status = (
        "partial" if missing_sources else "completed"
    )

    # ==================================================
    # 10. FINAL REPORT
    # ==================================================

    return {
        "report_id": str(uuid4()),

        "report_name": (
            "Construction Safety Inspection Report"
        ),

        "generated_at": datetime.now(
            timezone.utc
        ).isoformat(),

        "agent": "Reporting Agent",

        "status": report_status,

        "inspection_overview": inspection_overview,

        "execution_summary": execution_summary,

        "sections": sections,

        "consolidated_recommendations": recommendations,

        "human_review_required": True,

        # Preserve available executed agent outputs.
        "source_results": {
            name: source["result"]
            for name, source in source_registry.items()
            if source_status[name] == "available"
        },
    }
