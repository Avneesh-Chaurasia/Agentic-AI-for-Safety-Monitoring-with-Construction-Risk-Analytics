from typing import Any
from app.agents.state import SafetyAgentState

# User-facing agents
from app.agents.safety_agent import run_safety_agent
from app.agents.compliance_agent import run_compliance_agent
from app.agents.insurance_agent import run_insurance_agent
from app.agents.reporting_agent import run_reporting_agent

# Internal agents
from app.agents.detection_agent import run_detection_agent
from app.agents.risk_assessment_agent import run_risk_assessment_agent
from app.agents.alert_generation_agent import run_alert_generation_agent

# Supporting agent
from app.agents.site_risk_agent import run_site_risk_agent

def _track_execution(
    state: SafetyAgentState,
    node_name: str,
) -> dict[str, Any]:
    """Track nodes executed during the current workflow."""

    executed_agents = list(state.get("executed_agents", []))
    if node_name not in executed_agents:
        executed_agents.append(node_name)
    return {
        "executed_agents": executed_agents,
    }

# --------------------------------------------------
# NODE 1: DETECTION AGENT
# --------------------------------------------------
def detection_node(state: SafetyAgentState) -> dict[str, Any]:
    """
    Run detection on every image belonging to one inspection.
    All image detections are consolidated into one result.
    Subsequent agents therefore execute only once using
    the combined detection data.
    """
    storage_dir = state.get("storage_dir")
    existing_detections = state.get("detections")

    # --------------------------------------------------
    # BACKWARD COMPATIBILITY: PRECOMPUTED DETECTIONS
    # --------------------------------------------------
    if existing_detections is not None:
        if not isinstance(existing_detections, list):
            raise ValueError("Precomputed detections must be a list.")
        detection_result = {
            "agent": "Detection Agent",
            "status": "completed",
            "detections": existing_detections,
            "total_detections": len(existing_detections),
        }
        return {
            "detection_result": detection_result,
            "detections": existing_detections,
            **_track_execution(state, "detection_agent"),
        }

    # --------------------------------------------------
    # GET ALL IMAGE PATHS
    # --------------------------------------------------
    image_paths = state.get("image_paths") or []
    if not image_paths:
        image_path = state.get("image_path")
        if image_path:
            image_paths = [image_path]
    if not image_paths:
        raise ValueError(
            "At least one image_path or precomputed detections is required."
        )
    if not storage_dir:
        raise ValueError(
            "Storage directory is required for image detection."
        )
    if not isinstance(image_paths, list):
        raise ValueError("Image paths must be provided as a list.")

    # --------------------------------------------------
    # PROCESS EACH IMAGE
    # --------------------------------------------------
    image_results: list[dict[str, Any]] = []
    image_metadata: list[dict[str, Any]] = []

    all_detections: list[dict[str, Any]] = []
    all_general_detections: list[dict[str, Any]] = []
    all_ppe_detections: list[dict[str, Any]] = []
    all_site_detections: list[dict[str, Any]] = []

    all_person_detections: list[dict[str, Any]] = []
    all_forklift_detections: list[dict[str, Any]] = []

    for index, image_path in enumerate(image_paths):
        if not image_path:
            raise ValueError(
                f"Image path is missing for image {index + 1}."
            )
        result = run_detection_agent(
            image_path=image_path,
            output_dir=storage_dir,
        )
        if not isinstance(result, dict):
            raise ValueError(
                f"Invalid detection result for image {index + 1}."
            )
        
        detections = result.get("detections", [])
        if not isinstance(detections, list):
            raise ValueError(
                f"Detection results for image {index + 1} must be a list."
            )

        general_result = result.get("general_detection", {})
        ppe_result = result.get("ppe_detection", {})
        site_result = result.get("site_detection", {})

        if not isinstance(general_result, dict):
            general_result = {}
        if not isinstance(ppe_result, dict):
            ppe_result = {}
        if not isinstance(site_result, dict):
            site_result = {}

        general_detections = general_result.get("detections", [])
        ppe_detections = ppe_result.get("detections", [])
        site_detections = site_result.get("detections", [])

        if not isinstance(general_detections, list):
            general_detections = []
        if not isinstance(ppe_detections, list):
            ppe_detections = []
        if not isinstance(site_detections, list):
            site_detections = []

        # Collect person and forklift detections for this image.
        person_detections = result.get("person_detections", [])
        forklift_detections = result.get("forklift_detections", [])

        if not isinstance(person_detections, list):
            person_detections = []

        if not isinstance(forklift_detections, list):
            forklift_detections = []

        all_person_detections.extend(person_detections)
        all_forklift_detections.extend(forklift_detections)

        all_detections.extend(detections)
        all_general_detections.extend(general_detections)
        all_ppe_detections.extend(ppe_detections)
        all_site_detections.extend(site_detections)

        annotated_image = (
            general_result.get("annotated_image")
            or result.get("annotated_image")
            or ppe_result.get("annotated_image")
        )

        ppe_annotated_image = ppe_result.get("annotated_image")
        image_info = result.get("image", {})
        if not isinstance(image_info, dict):
            image_info = {}

        image_result = {
            **result,
            "image_index": index,
            "image_path": image_path,
            "annotated_image": annotated_image,
            "ppe_annotated_image": ppe_annotated_image,
        }
        image_results.append(image_result)
        image_metadata.append({
            "index": index,
            "filename": image_info.get("filename"),
            "original_image": image_path,
            "annotated_image": annotated_image,
            "ppe_annotated_image": ppe_annotated_image,
            "total_detections": len(detections),
            "image": image_info,
        })
    if not image_results:
        raise ValueError("No images were successfully processed.")

    # --------------------------------------------------
    # BUILD CONSOLIDATED DETECTION RESULT
    # --------------------------------------------------
    first_result = image_results[0]
    first_general = first_result.get("general_detection", {})
    first_ppe = first_result.get("ppe_detection", {})
    first_site = first_result.get("site_detection", {})

    if not isinstance(first_general, dict):
        first_general = {}
    if not isinstance(first_ppe, dict):
        first_ppe = {}
    if not isinstance(first_site, dict):
        first_site = {}

    detection_result = {
        **first_result,

        "agent": "Detection Agent",
        "status": "completed",
        "image": first_result.get("image", {}),
        "detections": all_detections,
        "total_detections": len(all_detections),
        "general_detection": {
            **first_general,
            "detections": all_general_detections,
            "total_detections": len(all_general_detections),
            "annotated_image": first_general.get("annotated_image"),
        },

        "ppe_detection": {
            **first_ppe,
            "detections": all_ppe_detections,
            "total_detections": len(all_ppe_detections),
            "annotated_image": first_ppe.get("annotated_image"),
            "image_results": [
                {
                    "image_index": item["image_index"],
                    "annotated_image": item.get(
                        "ppe_annotated_image"
                    ),
                    "total_detections": len(
                        item.get("ppe_detection", {}).get(
                            "detections", []
                        )
                    ),
                }
                for item in image_results
            ],
        },

        "site_detection": {
            **first_site,
            "detections": all_site_detections,
            "total_detections": len(all_site_detections),
        },

        "person_detections": all_person_detections,
        "total_person_detections": len(all_person_detections),
        "forklift_detections": all_forklift_detections,

        "image_results": image_results,
        "images": image_metadata,
        "total_images": len(image_paths),
    }

    # The first image remains the primary annotation for
    # existing frontend and backend consumers.
    primary_annotated_image = (
        detection_result["general_detection"].get("annotated_image")
        or detection_result["ppe_detection"].get("annotated_image")
    )

    return {
        "detection_result": detection_result,
        "detections": all_detections,
        "general_detections": all_general_detections,
        "ppe_detections": all_ppe_detections,
        "site_detections": all_site_detections,
        "person_detections": all_person_detections,
        "forklift_detections": all_forklift_detections,
        "annotated_image": primary_annotated_image,
        "image_results": image_results,
        "images": image_metadata,
        **_track_execution(state, "detection_agent"),
    }

# --------------------------------------------------
# NODE 2: HAZARD ANALYSIS / SAFETY AGENT
# --------------------------------------------------
def hazard_analysis_node(state: SafetyAgentState) -> dict[str, Any]:
    """
    Analyze each image independently using existing YOLO results.

    Falls back to combined detections for older workflows
    that do not provide image_results.
    """

    image_results = state.get("image_results")
    detections = state.get("detections")

    # --------------------------------------------------
    # 1. MULTI-IMAGE SAFETY ASSESSMENT
    # --------------------------------------------------
    if isinstance(image_results, list) and image_results:

        safety_assessment = run_safety_agent(
            image_results=image_results
        )

    # --------------------------------------------------
    # 2. BACKWARD COMPATIBILITY
    # --------------------------------------------------
    elif isinstance(detections, list):

        safety_assessment = run_safety_agent(
            detections=detections
        )

    else:
        raise ValueError(
            "Image results or valid detection results are required."
        )

    # --------------------------------------------------
    # 3. BUILD HAZARD ANALYSIS FOR DOWNSTREAM AGENTS
    # --------------------------------------------------
    hazard_analysis = {
        "hazards": safety_assessment.get("hazards", []),
        "total_hazards": safety_assessment.get("total_hazards", 0),
        "severity_counts": safety_assessment.get("severity_counts", {}),
        "recommendations": safety_assessment.get("recommendations", []),
        "assessment_status": safety_assessment.get(
            "assessment_status", "Needs Review"
        ),
        "assessment_message": safety_assessment.get(
            "assessment_message"
        ),
        "recognized_hazard_classes": safety_assessment.get(
            "recognized_hazard_classes", []
        ),
        "human_review_required": safety_assessment.get(
            "human_review_required", True
        ),

        # Image-wise assessment information.
        "image_assessments": safety_assessment.get(
            "image_assessments", []
        ),
        "overall_summary": safety_assessment.get(
            "overall_summary", {}
        ),
        "corrective_actions_by_image": safety_assessment.get(
            "corrective_actions_by_image", []
        ),

        # Worker statistics.
        "workers_detected": safety_assessment.get(
            "workers_detected", 0
        ),
        "workers_with_violations": safety_assessment.get(
            "workers_with_violations", 0
        ),
        "workers_without_detected_violations": safety_assessment.get(
            "workers_without_detected_violations"
        ),
        "unverified_violation_detections": safety_assessment.get(
            "unverified_violation_detections", 0
        ),
        "worker_count_fully_verified": safety_assessment.get(
            "worker_count_fully_verified", False
        ),
    }

    return {
        "safety_assessment": safety_assessment,
        "hazard_analysis": hazard_analysis,
        **_track_execution(state, "hazard_analysis_agent"),
    }

# --------------------------------------------------
# NODE 3: RISK ASSESSMENT AGENT
# --------------------------------------------------

def risk_assessment_node(state: SafetyAgentState) -> dict[str, Any]:
    """Calculate the overall construction-site risk."""

    hazard_analysis = state.get("hazard_analysis")

    if not isinstance(hazard_analysis, dict):
        raise ValueError("Hazard analysis is missing or invalid.")

    risk_assessment = run_risk_assessment_agent(
        hazard_analysis=hazard_analysis
    )

    return {
        "risk_assessment": risk_assessment,
        **_track_execution(state, "risk_assessment_agent"),
    }


# --------------------------------------------------
# NODE 4: SITE RISK / SAFETY ACTION PLAN
# --------------------------------------------------

def safety_recommendation_node(
    state: SafetyAgentState,
) -> dict[str, Any]:
    """Prioritize hazards and generate corrective action plans."""

    hazard_analysis = state.get("hazard_analysis", {})
    risk_assessment = state.get("risk_assessment", {})

    if not isinstance(hazard_analysis, dict):
        raise ValueError("Hazard analysis must be a dictionary.")

    if not isinstance(risk_assessment, dict):
        raise ValueError("Risk assessment must be a dictionary.")

    site_risk_result = run_site_risk_agent(
        hazard_result=hazard_analysis,
        risk_result=risk_assessment,
    )

    return {
        "site_risk_result": site_risk_result,
        "safety_recommendation_result": site_risk_result,
        **_track_execution(state, "safety_recommendation_agent"),
    }

# --------------------------------------------------
# NODE 5: COMPLIANCE AGENT
# --------------------------------------------------
def compliance_node(state: SafetyAgentState) -> dict[str, Any]:
    """Evaluate safety findings against supplied requirements."""

    safety_assessment = state.get("safety_assessment", {})
    requirements = state.get("compliance_requirements", [])

    if not isinstance(safety_assessment, dict):
        raise ValueError("Safety assessment must be a dictionary.")

    if not isinstance(requirements, list):
        raise ValueError("Compliance requirements must be a list.")

    print("\n========== COMPLIANCE DEBUG ==========")
    print("Project ID:", state.get("project_id"))
    print("Requirements received:", len(requirements))
    print("Requirements:", requirements)
    print("======================================\n")
    compliance_assessment = run_compliance_agent(
        safety_assessment=safety_assessment,
        requirements=requirements,
    )

    return {
        "compliance_assessment": compliance_assessment,
        **_track_execution(state, "compliance_agent"),
    }

# --------------------------------------------------
# NODE 6: INSURANCE AGENT
# --------------------------------------------------
def insurance_node(state: SafetyAgentState) -> dict[str, Any]:
    """Identify potential insurance-related risk exposures."""

    safety_assessment = state.get("safety_assessment", {})
    project_details = state.get("site_metadata", {})

    if not isinstance(safety_assessment, dict):
        raise ValueError("Safety assessment must be a dictionary.")

    if not isinstance(project_details, dict):
        raise ValueError("Project details must be a dictionary.")

    insurance_assessment = run_insurance_agent(
        safety_assessment=safety_assessment,
        project_details=project_details,
    )

    return {
        "insurance_assessment": insurance_assessment,
        **_track_execution(state, "insurance_agent"),
    }


# --------------------------------------------------
# NODE 7: ALERT GENERATION AGENT
# --------------------------------------------------

def alert_generation_node(
    state: SafetyAgentState,
) -> dict[str, Any]:
    """Generate alerts from combined safety and risk assessments."""

    safety_assessment = state.get("safety_assessment", {})
    risk_assessment = state.get("risk_assessment", {})

    if not isinstance(safety_assessment, dict):
        raise ValueError("Safety assessment must be a dictionary.")

    if not isinstance(risk_assessment, dict):
        raise ValueError("Risk assessment must be a dictionary.")

    alert_result = run_alert_generation_agent(
        safety_assessment=safety_assessment,
        risk_assessment=risk_assessment,
    )

    return {
        "alert_result": alert_result,
        "alerts": alert_result.get("alerts", []),
        **_track_execution(state, "alert_generation_agent"),
    }


# --------------------------------------------------
# NODE 8: REPORTING AGENT
# --------------------------------------------------

def reporting_node(state: SafetyAgentState) -> dict[str, Any]:
    """
    Generate one final report for the complete inspection.

    Existing reporting function, arguments, and report structure
    are retained. Multiple image metadata is added to inspection_data.
    """

    inspection_data = state.get("inspection_data", {})

    if not isinstance(inspection_data, dict):
        raise ValueError("Inspection data must be a dictionary.")

    # Preserve existing inspection and project information.
    inspection_data = {
        **inspection_data,
        "inspection_id": state.get("inspection_id"),
        "project_id": state.get("project_id"),
        "project_name": state.get("project_name"),
        "project_code": state.get("project_code"),
        "location": state.get("location"),
        "original_image": state.get("original_image"),
        "annotated_image": state.get("annotated_image"),
        "storage_dir": state.get("storage_dir"),

        # Additional multi-image information.
        "images": state.get("images", []),
        "image_results": state.get("image_results", []),
        "image_paths": state.get("image_paths", []),
    }

    detection_result = state.get("detection_result", {})

    ppe_result = (
        detection_result.get("ppe_detection", {})
        if isinstance(detection_result, dict)
        else {}
    )

    # Keep the first PPE annotation for existing report consumers.
    inspection_data["ppe_image"] = (
        ppe_result.get("annotated_image")
        if isinstance(ppe_result, dict)
        else None
    )

    # Generate the report exactly once for this inspection.
    inspection_report = run_reporting_agent(
        inspection_data=inspection_data,
        detection_result=state.get("detection_result"),
        safety_assessment=state.get("safety_assessment"),
        risk_assessment=state.get("risk_assessment"),
        compliance_assessment=state.get("compliance_assessment"),
        insurance_assessment=state.get("insurance_assessment"),
        alert_result=state.get("alert_result"),
        site_risk_result=state.get("site_risk_result"),

        # Existing reporting and execution tracking.
        safety_recommendation_result=state.get(
            "safety_recommendation_result"
        ),
        selected_agents=state.get("selected_agents"),
        executed_agents=state.get("executed_agents"),
        execution_mode=state.get("execution_mode", "all"),
        execution_plan=state.get("execution_plan"),
    )

    return {
        "inspection_report": inspection_report,
        **_track_execution(state, "reporting_agent"),
    }
