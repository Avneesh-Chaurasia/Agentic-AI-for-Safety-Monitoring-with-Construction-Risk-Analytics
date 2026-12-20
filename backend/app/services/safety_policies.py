# backend/app/services/safety_policies.py

from typing import Any, Optional


# =========================================================
# CONSTRUCTSAFE AI - DEFAULT CONSTRUCTION SAFETY POLICIES
# =========================================================

SAFETY_POLICIES: dict[str, dict[str, Any]] = {

    # -----------------------------------------------------
    # PPE POLICIES
    # -----------------------------------------------------

    "PPE-001": {
        "policy_code": "PPE-001",
        "policy_name": "Mandatory Safety Helmet",
        "category": "PPE",
        "description": "Workers must wear safety helmets in designated construction work areas.",
        "severity": "High",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "required_equipment": ["helmet"],
            "violation_classes": ["no_helmet"],
            "trigger": "A worker is detected without a safety helmet.",
            "recommended_action": "Stop the affected task and provide a suitable safety helmet.",
        },
    },

    "PPE-002": {
        "policy_code": "PPE-002",
        "policy_name": "Mandatory High-Visibility Vest",
        "category": "PPE",
        "description": "Workers must wear appropriate high-visibility clothing in designated work zones.",
        "severity": "High",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "required_equipment": ["vest"],
            "violation_classes": ["no_vest"],
            "trigger": "A worker is detected without a required safety vest.",
            "recommended_action": "Provide high-visibility clothing before work continues.",
        },
    },

    "PPE-003": {
        "policy_code": "PPE-003",
        "policy_name": "Required Safety Footwear",
        "category": "PPE",
        "description": "Workers must use suitable protective footwear where site hazards require it.",
        "severity": "High",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "required_equipment": ["safety_shoe"],
            "violation_classes": ["no_boots", "no_safety_shoe"],
            "trigger": "Required protective footwear is missing.",
            "recommended_action": "Require suitable protective footwear before entering the affected work area.",
        },
    },

    "PPE-004": {
        "policy_code": "PPE-004",
        "policy_name": "Eye Protection",
        "category": "PPE",
        "description": "Suitable eye protection must be used during activities involving eye hazards.",
        "severity": "Medium",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "required_equipment": ["goggles"],
            "violation_classes": ["no_goggle", "no_goggles"],
            "trigger": "Required eye protection is missing during hazardous work.",
            "recommended_action": "Provide suitable eye protection and verify the work activity's PPE requirements.",
        },
    },

    "PPE-005": {
        "policy_code": "PPE-005",
        "policy_name": "Hand Protection",
        "category": "PPE",
        "description": "Suitable gloves must be used for tasks with hand injury or exposure hazards.",
        "severity": "Medium",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "required_equipment": ["gloves"],
            "violation_classes": ["no_gloves"],
            "trigger": "Required hand protection is missing.",
            "recommended_action": "Provide task-appropriate protective gloves.",
        },
    },

    # -----------------------------------------------------
    # SITE HAZARD POLICIES
    # -----------------------------------------------------

    "SITE-001": {
        "policy_code": "SITE-001",
        "policy_name": "Open Edge and Fall Protection",
        "category": "Fall Protection",
        "description": "Open edges and elevated work areas must have appropriate fall protection.",
        "severity": "Critical",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "violation_classes": ["unprotected_edge", "fall_hazard"],
            "trigger": "An unprotected elevated edge or fall hazard is identified.",
            "recommended_action": "Restrict access and install appropriate guardrails or fall protection.",
        },
    },

    "SITE-002": {
        "policy_code": "SITE-002",
        "policy_name": "Safe Excavation",
        "category": "Excavation",
        "description": "Excavations must be assessed and protected against collapse and unsafe access.",
        "severity": "Critical",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "violation_classes": ["unsafe_excavation", "excavation_hazard"],
            "trigger": "An excavation hazard or unsafe excavation condition is identified.",
            "recommended_action": "Restrict access and arrange a competent excavation safety inspection.",
        },
    },

    "SITE-003": {
        "policy_code": "SITE-003",
        "policy_name": "Equipment and Vehicle Separation",
        "category": "Heavy Equipment",
        "description": "Workers must be protected from moving construction equipment and vehicles.",
        "severity": "High",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "violation_classes": ["equipment_collision_risk", "unsafe_vehicle_proximity"],
            "trigger": "A potential worker-equipment collision hazard is identified.",
            "recommended_action": "Separate pedestrian and equipment routes and use appropriate traffic controls.",
        },
    },

    "SITE-004": {
        "policy_code": "SITE-004",
        "policy_name": "Barricades and Restricted Areas",
        "category": "Site Access",
        "description": "Hazardous areas must be isolated using appropriate barricades and access controls.",
        "severity": "High",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "violation_classes": ["missing_barricade", "restricted_area_access"],
            "trigger": "A hazardous area lacks required isolation or access control.",
            "recommended_action": "Install suitable barricades and restrict unauthorized access.",
        },
    },

    "SITE-005": {
        "policy_code": "SITE-005",
        "policy_name": "Housekeeping and Clear Walkways",
        "category": "Housekeeping",
        "description": "Walkways and work areas must be maintained to reduce trip and obstruction hazards.",
        "severity": "Medium",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "violation_classes": ["blocked_walkway", "trip_hazard", "poor_housekeeping"],
            "trigger": "A walkway or work area contains a significant obstruction or trip hazard.",
            "recommended_action": "Remove obstructions and maintain a clear, safe access route.",
        },
    },

    # -----------------------------------------------------
    # INCIDENT POLICIES
    # -----------------------------------------------------

    "INC-001": {
        "policy_code": "INC-001",
        "policy_name": "Incident Reporting",
        "category": "Incident Management",
        "description": "Workplace injuries, dangerous occurrences, and significant near misses must be reported.",
        "severity": "High",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "trigger": "An injury, dangerous occurrence, or significant near miss is reported.",
            "required_actions": [
                "Record the incident details.",
                "Notify the responsible site supervisor.",
                "Preserve relevant evidence where appropriate.",
                "Arrange investigation and corrective action.",
            ],
        },
    },

    "INC-002": {
        "policy_code": "INC-002",
        "policy_name": "Immediate Hazard Escalation",
        "category": "Incident Management",
        "description": "Potentially life-threatening hazards must be escalated immediately.",
        "severity": "Critical",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "trigger": "A critical or potentially life-threatening hazard is detected.",
            "required_actions": [
                "Notify the designated site safety authority.",
                "Restrict access to the affected area where appropriate.",
                "Arrange immediate human assessment.",
            ],
        },
    },

    # -----------------------------------------------------
    # INSPECTION POLICIES
    # -----------------------------------------------------

    "INS-001": {
        "policy_code": "INS-001",
        "policy_name": "Safety Inspection Follow-Up",
        "category": "Inspection",
        "description": "Inspection findings must be reviewed and assigned appropriate corrective actions.",
        "severity": "High",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "trigger": "A safety inspection identifies one or more hazards.",
            "required_actions": [
                "Record the finding.",
                "Assign a responsible person.",
                "Set a corrective action deadline.",
                "Verify closure of the finding.",
            ],
        },
    },

    "INS-002": {
        "policy_code": "INS-002",
        "policy_name": "Human Review of AI Findings",
        "category": "AI Governance",
        "description": "AI-generated safety findings must be reviewed by a qualified person before being treated as confirmed violations.",
        "severity": "High",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "trigger": "An AI system generates a safety violation or risk finding.",
            "required_actions": [
                "Retain the AI finding and supporting evidence.",
                "Request human review.",
                "Record the review decision.",
            ],
        },
    },

    # -----------------------------------------------------
    # INSURANCE / RISK MANAGEMENT POLICIES
    # -----------------------------------------------------

    "INSURANCE-001": {
        "policy_code": "INSURANCE-001",
        "policy_name": "Insurance Risk Evidence",
        "category": "Insurance",
        "description": "Safety inspection and incident records may support insurance risk assessment but do not independently determine coverage.",
        "severity": "Medium",
        "is_mandatory": True,
        "requires_human_review": True,
        "rules": {
            "trigger": "An insurance risk assessment uses safety or incident records.",
            "required_actions": [
                "Use authorized project records only.",
                "Retain evidence references and assessment dates.",
                "Require qualified review of insurance-related decisions.",
                "Refer coverage and claim decisions to the insurer or authorized professional.",
            ],
        },
    },
}


# =========================================================
# POLICY ACCESS
# =========================================================

def get_all_safety_policies() -> list[dict[str, Any]]:
    """Return all configured default safety policies."""
    return list(SAFETY_POLICIES.values())


def get_safety_policy(policy_code: str) -> Optional[dict[str, Any]]:
    """Get one policy using its policy code."""
    return SAFETY_POLICIES.get(policy_code)


def get_policies_by_category(category: str) -> list[dict[str, Any]]:
    """Return policies belonging to a category."""
    normalized_category = category.strip().lower()

    return [
        policy
        for policy in SAFETY_POLICIES.values()
        if policy["category"].lower() == normalized_category
    ]


# =========================================================
# POLICY EVALUATION
# =========================================================

def evaluate_safety_finding(
    finding: dict[str, Any],
) -> dict[str, Any]:
    """
    Evaluate a structured AI finding against configured policies.

    Expected finding examples:
        {"class_name": "no_helmet", "confidence": 0.94}
        {"class_name": "no_vest", "confidence": 0.87}

    This function does not perform image detection.
    It evaluates findings produced by your detector or risk engine.
    """

    class_name = str(
        finding.get("class_name")
        or finding.get("label")
        or finding.get("hazard_type")
        or ""
    ).strip().lower()

    confidence = finding.get("confidence", 0.0)

    try:
        confidence = float(confidence)
    except (TypeError, ValueError):
        confidence = 0.0

    matched_policies = []

    for policy in SAFETY_POLICIES.values():
        rules = policy.get("rules", {})
        violation_classes = [
            str(item).lower()
            for item in rules.get("violation_classes", [])
        ]

        if class_name and class_name in violation_classes:
            matched_policies.append(policy)

    return {
        "finding": finding,
        "matched_policy_codes": [
            policy["policy_code"]
            for policy in matched_policies
        ],
        "matched_policies": matched_policies,
        "policy_violation_detected": bool(matched_policies),
        "confidence": confidence,
        "human_review_required": any(
            policy.get("requires_human_review", True)
            for policy in matched_policies
        ),
        "recommended_actions": [
            policy["rules"].get("recommended_action")
            for policy in matched_policies
            if policy["rules"].get("recommended_action")
        ],
    }


# =========================================================
# RISK SEVERITY
# =========================================================

SEVERITY_SCORES = {
    "Low": 1,
    "Medium": 2,
    "High": 3,
    "Critical": 4,
}


def calculate_policy_risk(
    matched_policies: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Calculate a simple policy-based risk summary.

    This is a configurable application score, not a legally
    standardized construction risk calculation.
    """

    if not matched_policies:
        return {
            "risk_level": "Low",
            "risk_score": 0,
            "matched_policy_count": 0,
        }

    highest_severity = max(
        (
            policy.get("severity", "Medium")
            for policy in matched_policies
        ),
        key=lambda severity: SEVERITY_SCORES.get(severity, 2),
    )

    risk_score = SEVERITY_SCORES.get(
        highest_severity,
        2,
    ) * 25

    return {
        "risk_level": highest_severity,
        "risk_score": risk_score,
        "matched_policy_count": len(matched_policies),
    }
