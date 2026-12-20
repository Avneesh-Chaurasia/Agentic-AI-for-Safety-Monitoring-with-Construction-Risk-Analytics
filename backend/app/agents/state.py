from typing import Any, TypedDict
class SafetyAgentState(TypedDict, total=False):
    """
    Shared state for the ConstructSafe AI multi-agent workflow.

    All LangGraph nodes read the required information
    and return updates to this shared state.
    """
    # Detection breakdown
    general_detections: list[dict[str, Any]]
    ppe_detections: list[dict[str, Any]]
    site_detections: list[dict[str, Any]]

    # PPE analysis
    ppe_analysis: dict[str, Any]

    # Site observations, separate from safety findings
    site_observations: list[dict[str, Any]]

    # --------------------------------------------------
    # 1. INITIAL INSPECTION INPUT
    # --------------------------------------------------
    image_path: str
    image_paths: list[str]
    image_results: list[dict[str, Any]]
    images: list[dict[str, Any]]

    site_id: str
    inspection_id: str
    site_metadata: dict[str, Any]
    inspection_data: dict[str, Any]

    # --------------------------------------------------
    # 2. EXECUTION CONFIGURATION
    # --------------------------------------------------

    execution_mode: str
    selected_agents: list[str]
    execution_plan: list[str]
    supporting_agents: list[str]
    executed_agents: list[str]

    # --------------------------------------------------
    # 3. PROJECT INFORMATION
    # --------------------------------------------------

    project_id: int | None
    project_name: str | None
    project_code: str | None
    location: str | None

    # Retained for backward compatibility.
    # These refer to the first image.
    original_image: str | None
    annotated_image: str | None
    storage_dir: str | None

    # --------------------------------------------------
    # 4. DETECTION AGENT
    # --------------------------------------------------

    detections: list[dict[str, Any]]
    detection_result: dict[str, Any]
    # Worker and equipment detections
    person_detections: list[dict[str, Any]]
    forklift_detections: list[dict[str, Any]]

    # --------------------------------------------------
    # 5. SAFETY / HAZARD ANALYSIS
    # --------------------------------------------------

    safety_assessment: dict[str, Any]
    hazard_analysis: dict[str, Any]

    # Retained for compatibility with existing code.
    hazards: list[dict[str, Any]]
    # Worker-level safety statistics
    workers_detected: int
    workers_with_violations: int
    workers_without_detected_violations: int | None
    unverified_violation_detections: int
    worker_count_fully_verified: bool

    # --------------------------------------------------
    # 6. RISK ASSESSMENT AGENT
    # --------------------------------------------------

    risk_assessment: dict[str, Any]

    # --------------------------------------------------
    # 7. SITE RISK / CORRECTIVE ACTIONS
    # --------------------------------------------------
    site_risk_result: dict[str, Any]

    # Retained for compatibility with existing code.
    recommendations: list[dict[str, Any]]

    # --------------------------------------------------
    # 8. COMPLIANCE AGENT
    # --------------------------------------------------
    compliance_requirements: list[dict[str, Any]]
    compliance_assessment: dict[str, Any]

    # --------------------------------------------------
    # 9. INSURANCE AGENT
    # -------------------------------------------------
    insurance_assessment: dict[str, Any]

    # --------------------------------------------------
    # 10. ALERT GENERATION AGENT
    # --------------------------------------------------
    alert_result: dict[str, Any]
    alerts: list[dict[str, Any]]

    # --------------------------------------------------
    # 11. SAFETY RECOMMENDATION AGENT
    # -------------------------------------------------
    safety_recommendation_result: dict[str, Any]

    # --------------------------------------------------
    # 12. REPORTING AGENT
    # --------------------------------------------------
    inspection_report: dict[str, Any]
    reporting_context: dict[str, Any]