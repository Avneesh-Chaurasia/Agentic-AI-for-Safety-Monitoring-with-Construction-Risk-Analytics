from typing import Any
from langgraph.graph import END, START, StateGraph
from app.agents.state import SafetyAgentState
from app.agents.nodes import (
    detection_node,
    hazard_analysis_node,
    risk_assessment_node,
    safety_recommendation_node,
    compliance_node,
    insurance_node,
    alert_generation_node,
    reporting_node,
)
from app.agents.routing_agents import get_execution_plan

# --------------------------------------------------
# AVAILABLE LANGGRAPH NODES
# --------------------------------------------------
AGENT_NODES = {
    "detection_agent": detection_node,
    "hazard_analysis_agent": hazard_analysis_node,
    "risk_assessment_agent": risk_assessment_node,
    "safety_recommendation_agent": safety_recommendation_node,
    "compliance_agent": compliance_node,
    "insurance_agent": insurance_node,
    "alert_generation_agent": alert_generation_node,
    "reporting_agent": reporting_node,
}

# --------------------------------------------------
# BUILD CONSTRUCTION SAFETY GRAPH
# --------------------------------------------------
def build_safety_graph(
    execution_plan: list[str] | None = None,
):
    """
    Build a LangGraph workflow using the supplied execution plan.
    Reporting Agent must always execute last.
    """

    if execution_plan is None:
        execution_plan = get_execution_plan("all")["execution_plan"]
    if not isinstance(execution_plan, list) or not execution_plan:
        raise ValueError("Execution plan must be a non-empty list.")
    if execution_plan[-1] != "reporting_agent":
        raise ValueError("Reporting Agent must execute last.")
    if len(execution_plan) != len(set(execution_plan)):
        raise ValueError("Execution plan contains duplicate nodes.")

    invalid_nodes = set(execution_plan) - set(AGENT_NODES)
    if invalid_nodes:
        raise ValueError(
            f"Unknown workflow nodes: {', '.join(sorted(invalid_nodes))}"
        )

    builder = StateGraph(SafetyAgentState)
    for node_name in execution_plan:
        builder.add_node(node_name, AGENT_NODES[node_name])

    builder.add_edge(START, execution_plan[0])
    for current_node, next_node in zip(
        execution_plan,
        execution_plan[1:],
    ):
        builder.add_edge(current_node, next_node)

    builder.add_edge(execution_plan[-1], END)
    return builder.compile()


# --------------------------------------------------
# DEFAULT GRAPH (BACKWARD COMPATIBILITY)
# --------------------------------------------------
safety_graph = build_safety_graph()


# --------------------------------------------------
# EXECUTE SAFETY GRAPH
# --------------------------------------------------
def run_safety_graph(
    image_path: str | None = None,
    site_id: str = "",
    inspection_id: str = "",
    site_metadata: dict[str, Any] | None = None,
    detections: list[dict[str, Any]] | None = None,
    inspection_data: dict[str, Any] | None = None,
    compliance_requirements: list[dict[str, Any]] | None = None,
    project_id: int | None = None,
    project_name: str | None = None,
    project_code: str | None = None,
    location: str | None = None,
    original_image: str | None = None,
    annotated_image: str | None = None,
    execution_mode: str = "all",
    selected_agents: list[str] | None = None,
    storage_dir: str | None = None,
    image_paths: list[str] | None = None,
) -> dict[str, Any]:
    """
    Execute Run All, Single Agent, or Custom Agent workflow.
    Accepts:
        1. image_path for existing single-image callers.
        2. image_paths for multiple images in one inspection.
        3. Precomputed detections for testing or reuse.
    If image_paths is provided, it takes precedence over image_path.
    Reporting Agent always executes once and executes last.
    """

    # -----------------------------------------------
    # NORMALIZE IMAGE INPUT
    # -----------------------------------------------
    normalized_image_paths: list[str] = []
    if image_paths is not None:
        if not isinstance(image_paths, list):
            raise ValueError("image_paths must be a list.")

        if not all(
            isinstance(path, str) and path.strip()
            for path in image_paths
        ):
            raise ValueError(
                "Every image path must be a non-empty string."
            )

        normalized_image_paths = [
            path.strip() for path in image_paths
        ]

    elif image_path:
        normalized_image_paths = [image_path]

    # -----------------------------------------------
    # VALIDATE INPUT
    # -----------------------------------------------
    if detections is None and not normalized_image_paths:
        raise ValueError(
            "Either image_path, image_paths, or precomputed detections "
            "must be provided."
        )

    if detections is not None and not isinstance(detections, list):
        raise ValueError("Detections must be a list.")

    if site_metadata is not None and not isinstance(site_metadata, dict):
        raise ValueError("site_metadata must be a dictionary.")

    if inspection_data is not None and not isinstance(inspection_data, dict):
        raise ValueError("inspection_data must be a dictionary.")

    if compliance_requirements is not None and not isinstance(
        compliance_requirements, list
    ):
        raise ValueError("compliance_requirements must be a list.")

    if selected_agents is not None and not isinstance(selected_agents, list):
        raise ValueError("selected_agents must be a list.")

    if storage_dir is not None and not isinstance(storage_dir, str):
        raise ValueError("storage_dir must be a string.")

    # -----------------------------------------------
    # CREATE EXECUTION PLAN
    # -----------------------------------------------
    plan_result = get_execution_plan(
        execution_mode=execution_mode,
        selected_agents=selected_agents,
    )
    execution_plan = plan_result["execution_plan"]

    # -----------------------------------------------
    # INITIAL GRAPH STATE
    # -----------------------------------------------
    primary_image_path = (
        normalized_image_paths[0]
        if normalized_image_paths
        else image_path or ""
    )

    initial_state: SafetyAgentState = {
        "image_path": primary_image_path,
        "image_paths": normalized_image_paths,
        "image_results": [],
        "images": [],
        "site_id": site_id,
        "inspection_id": inspection_id,
        "site_metadata": site_metadata or {},
        "inspection_data": inspection_data or {},
        "compliance_requirements": compliance_requirements or [],
        "execution_mode": plan_result["execution_mode"],
        "selected_agents": plan_result["selected_agents"],
        "execution_plan": execution_plan,
        "supporting_agents": plan_result["supporting_agents"],
        "executed_agents": [],
        "project_id": project_id,
        "project_name": project_name,
        "project_code": project_code,
        "location": location,
        "original_image": original_image,
        "annotated_image": annotated_image,
        "storage_dir": storage_dir,
    }

    if detections is not None:
        initial_state["detections"] = detections

    # -----------------------------------------------
    # BUILD AND EXECUTE REQUEST-SPECIFIC GRAPH
    # -----------------------------------------------
    print("\n========== GRAPH INPUT DEBUG ==========")
    print("Compliance requirements:", len(initial_state["compliance_requirements"]))
    print("Requirements data:", initial_state["compliance_requirements"])
    print("=======================================\n")
    workflow = build_safety_graph(execution_plan)
    result = workflow.invoke(initial_state)
    return result
