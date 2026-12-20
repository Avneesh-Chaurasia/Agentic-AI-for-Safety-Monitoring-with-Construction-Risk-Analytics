
from typing import Any


# ==================================================
# USER-SELECTABLE AGENTS
# ==================================================

# Reporting Agent is automatic and always runs last.
AVAILABLE_AGENTS = {
    "safety",
    "risk_assessment",
    "compliance",
    "insurance",
}


# ==================================================
# AGENT DEPENDENCIES
# ==================================================

# Internal agents are automatically included when required.
#
# Detection Agent:
#   Required by all user-facing agents.
#
# Hazard Analysis Agent:
#   Generates the safety assessment used by downstream agents.
#
# Risk Assessment Agent:
#   Required for Alert Generation.
#
# Safety Recommendation Agent:
#   Generates corrective actions and Site Risk information.
#
# Alert Generation Agent:
#   Runs for every selected-agent execution.

AGENT_DEPENDENCIES = {
    "safety": [
        "detection_agent",
        "hazard_analysis_agent",
        "risk_assessment_agent",
        "safety_recommendation_agent",
        "alert_generation_agent",
    ],

    "risk_assessment": [
        "detection_agent",
        "hazard_analysis_agent",
        "risk_assessment_agent",
        "safety_recommendation_agent",
        "alert_generation_agent",
    ],

    "compliance": [
        "detection_agent",
        "hazard_analysis_agent",
        "risk_assessment_agent",
        "compliance_agent",
        "alert_generation_agent",
    ],

    "insurance": [
        "detection_agent",
        "hazard_analysis_agent",
        "risk_assessment_agent",
        "insurance_agent",
        "alert_generation_agent",
    ],
}


# ==================================================
# COMPLETE WORKFLOW - RUN ALL
# ==================================================

RUN_ALL_AGENTS = [
    "detection_agent",
    "hazard_analysis_agent",
    "risk_assessment_agent",
    "safety_recommendation_agent",
    "compliance_agent",
    "insurance_agent",
    "alert_generation_agent",
    "reporting_agent",
]


# ==================================================
# SELECTED AGENT TO WORKFLOW NODE MAPPING
# ==================================================

SELECTED_NODE_MAP = {
    "safety": "hazard_analysis_agent",
    "risk_assessment": "risk_assessment_agent",
    "compliance": "compliance_agent",
    "insurance": "insurance_agent",
}


# ==================================================
# EXECUTION PLAN GENERATOR
# ==================================================

def get_execution_plan(
    execution_mode: str = "all",
    selected_agents: list[str] | None = None,
) -> dict[str, Any]:
    """
    Create the execution plan for:

        1. Run All
        2. Single Agent
        3. Custom Agent Selection

    Required supporting agents execute automatically.

    Alert Generation executes for every selected-agent
    workflow because alerts are required in every report.

    Reporting Agent always executes exactly once and last.
    """

    # --------------------------------------------------
    # VALIDATE EXECUTION MODE
    # --------------------------------------------------

    if not isinstance(execution_mode, str):
        raise ValueError("Execution mode must be a string.")

    execution_mode = execution_mode.strip().lower()

    if execution_mode not in {"all", "single", "custom"}:
        raise ValueError(
            "Invalid execution mode. Choose all, single, or custom."
        )

    # --------------------------------------------------
    # RUN ALL
    # --------------------------------------------------

    if execution_mode == "all":
        return {
            "execution_mode": "all",
            "selected_agents": sorted(AVAILABLE_AGENTS),
            "execution_plan": RUN_ALL_AGENTS.copy(),
            "supporting_agents": [],
        }

    # --------------------------------------------------
    # NORMALIZE AND VALIDATE SELECTION
    # --------------------------------------------------

    if selected_agents is None or not isinstance(selected_agents, list):
        raise ValueError("Select at least one agent to execute.")

    normalized_agents = list(dict.fromkeys(
        agent.strip().lower()
        for agent in selected_agents
        if isinstance(agent, str) and agent.strip()
    ))

    if not normalized_agents:
        raise ValueError("Select at least one valid agent to execute.")

    invalid_agents = set(normalized_agents) - AVAILABLE_AGENTS

    if invalid_agents:
        raise ValueError(
            f"Invalid agents selected: {', '.join(sorted(invalid_agents))}. "
            f"Available agents: {', '.join(sorted(AVAILABLE_AGENTS))}."
        )

    if execution_mode == "single" and len(normalized_agents) != 1:
        raise ValueError(
            "Single mode requires exactly one selected agent."
        )

    # --------------------------------------------------
    # COLLECT REQUIRED WORKFLOW NODES
    # --------------------------------------------------

    required_agents = set()

    for agent in normalized_agents:
        required_agents.update(AGENT_DEPENDENCIES[agent])

    # --------------------------------------------------
    # BUILD ORDERED EXECUTION PLAN
    # --------------------------------------------------

    execution_plan = []

    # Preserve the established workflow execution order.
    ordered_nodes = RUN_ALL_AGENTS[:-1]

    for node in ordered_nodes:
        if node in required_agents:
            execution_plan.append(node)

    # Reporting Agent must always execute last.
    execution_plan.append("reporting_agent")

    # --------------------------------------------------
    # IDENTIFY SUPPORTING AGENTS
    # --------------------------------------------------

    selected_nodes = {
        SELECTED_NODE_MAP[agent]
        for agent in normalized_agents
    }

    supporting_agents = [
        node
        for node in execution_plan
        if node not in selected_nodes
        and node != "reporting_agent"
    ]

    # --------------------------------------------------
    # RETURN EXECUTION CONFIGURATION
    # --------------------------------------------------

    return {
        "execution_mode": execution_mode,
        "selected_agents": normalized_agents,
        "execution_plan": execution_plan,
        "supporting_agents": supporting_agents,
    }
