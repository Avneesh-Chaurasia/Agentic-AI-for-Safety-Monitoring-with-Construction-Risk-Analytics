# # backend/app/agents/compliance_agent.py
# from typing import Any
# # --------------------------------------------------
# # REQUIREMENT MAPPING
# # --------------------------------------------------
# REQUIREMENT_KEYWORDS = {
#     "PPE": [
#         "ppe",
#         "personal protective equipment",
#         "helmet",
#         "safety vest"
#         "protective equipment",
#     ],
#     "Work at Height": [
#         "fall protection",
#         "work at height",
#         "height safety",
#         "fall arrest",
#         "edge protection",
#     ],
#     "Equipment": [
#         "equipment",
#         "machinery",
#         "excavator",
#         "truck",
#         "wheel loader",
#     ],
#     "Emergency": [
#         "emergency",
#         "first aid",
#         "emergency preparedness",
#         "emergency exit",
#     ],
#     "Site Conditions": [
#         "housekeeping",
#         "walkway",
#         "debris",
#         "cable management",
#         "site conditions",
#     ],
#     "Training": [
#         "training",
#         "worker induction",
#         "safety training",
#     ],
# }


# # --------------------------------------------------
# # HELPER FUNCTIONS
# # --------------------------------------------------

# def normalize_text(value: Any) -> str:
#     """Normalize text for requirement matching."""

#     return str(value or "").strip().lower()


# def match_requirement(
#     requirement: dict[str, Any],
# ) -> list[str]:
#     """Identify categories supported by the requirement."""

#     text = " ".join([
#         normalize_text(requirement.get("requirement")),
#         normalize_text(requirement.get("category")),
#         normalize_text(requirement.get("description")),
#     ])

#     matched_categories = []

#     for category, keywords in REQUIREMENT_KEYWORDS.items():
#         if any(keyword in text for keyword in keywords):
#             matched_categories.append(category)

#     return matched_categories


# # --------------------------------------------------
# # COMPLIANCE AGENT
# # --------------------------------------------------

# def run_compliance_agent(
#     safety_assessment: dict[str, Any],
#     requirements: list[dict[str, Any]],
# ) -> dict[str, Any]:
#     """
#     Evaluate stored compliance requirements against
#     the available construction-site safety findings.

#     This agent provides preliminary assessments only.
#     It does not certify legal or regulatory compliance.
#     """

#     # --------------------------------------------------
#     # 1. INPUT VALIDATION
#     # --------------------------------------------------

#     if not isinstance(safety_assessment, dict):
#         raise TypeError(
#             "safety_assessment must be a dictionary."
#         )

#     if not isinstance(requirements, list):
#         raise TypeError(
#             "requirements must be a list."
#         )

#     if not all(isinstance(item, dict) for item in requirements):
#         raise TypeError(
#             "Each requirement must be a dictionary."
#         )

#     hazards = safety_assessment.get("hazards", [])

#     if not isinstance(hazards, list):
#         raise TypeError(
#             "safety_assessment hazards must be a list."
#         )

#     if not all(isinstance(item, dict) for item in hazards):
#         raise TypeError(
#             "Each hazard must be a dictionary."
#         )

#     # --------------------------------------------------
#     # 2. EVALUATE REQUIREMENTS
#     # --------------------------------------------------

#     evaluated_requirements = []

#     for requirement in requirements:

#         matched_categories = match_requirement(requirement)

#         matching_hazards = [
#             hazard
#             for hazard in hazards
#             if normalize_text(hazard.get("category"))
#             == "ppe violation"
#             and "PPE" in matched_categories
#         ]

#         # Equipment presence is not proof of non-compliance.
#         equipment_observations = [
#             hazard
#             for hazard in hazards
#             if normalize_text(hazard.get("category"))
#             == "site observation"
#             and "Equipment" in matched_categories
#         ]

#         if matching_hazards:
#             assessment = "Potential Issue"

#             evidence = [
#                 {
#                     "hazard": hazard.get("hazard"),
#                     "severity": hazard.get("severity"),
#                     "description": hazard.get("description"),
#                     "confidence": hazard.get("confidence"),
#                 }
#                 for hazard in matching_hazards
#             ]

#             explanation = (
#                 "Potential PPE non-compliance was identified. "
#                 "A qualified person must verify the findings."
#             )

#         elif equipment_observations:
#             assessment = "Insufficient Evidence"

#             evidence = [
#                 {
#                     "hazard": hazard.get("hazard"),
#                     "description": hazard.get("description"),
#                 }
#                 for hazard in equipment_observations
#             ]

#             explanation = (
#                 "Equipment was detected, but its inspection "
#                 "records and operating condition cannot be "
#                 "verified from this image."
#             )

#         else:
#             assessment = "Insufficient Evidence"
#             evidence = []

#             explanation = (
#                 "The available inspection findings do not "
#                 "provide sufficient evidence to verify this "
#                 "requirement."
#             )

#         evaluated_requirements.append({
#             "requirement_id": requirement.get("id"),
#             "requirement": requirement.get("requirement"),
#             "category": requirement.get("category"),
#             "priority": requirement.get("priority"),
#             "assessment": assessment,
#             "suggested_status": "Needs Review",
#             "matched_categories": matched_categories,
#             "evidence": evidence,
#             "explanation": explanation,
#         })

#     # --------------------------------------------------
#     # 3. CALCULATE SUMMARY
#     # --------------------------------------------------

#     potential_issues = sum(
#         item["assessment"] == "Potential Issue"
#         for item in evaluated_requirements
#     )

#     insufficient_evidence = sum(
#         item["assessment"] == "Insufficient Evidence"
#         for item in evaluated_requirements
#     )

#     recommendations = []

#     if potential_issues:
#         recommendations.append(
#             "Review potential PPE violations and verify "
#             "corrective actions at the construction site."
#         )

#     if insufficient_evidence:
#         recommendations.append(
#             "Collect additional inspection evidence and "
#             "review supporting documents for requirements "
#             "that cannot be verified visually."
#         )

#     if not requirements:
#         recommendations.append(
#             "No compliance requirements were provided. "
#             "Load the project's compliance checklist."
#         )

#     # --------------------------------------------------
#     # 4. FINAL COMPLIANCE ASSESSMENT
#     # --------------------------------------------------

#     return {
#         "agent": "Compliance Agent",
#         "status": "completed",
#         "assessment_type": "rule_based",
#         "total_requirements": len(requirements),
#         "potential_issues": potential_issues,
#         "insufficient_evidence": insufficient_evidence,
#         "evaluated_requirements": evaluated_requirements,
#         "recommendations": recommendations,
#         "human_review_required": True,
#         "compliance_certified": False,
#     }


from typing import Any


# --------------------------------------------------
# REQUIREMENT MAPPING
# --------------------------------------------------

REQUIREMENT_KEYWORDS = {
    "PPE": [
        "ppe",
        "personal protective equipment",
        "helmet",
        "safety vest",
        "protective equipment",
        "gloves",
        "safety footwear",
        "safety shoes",
        "goggles",
    ],
    "Work at Height": [
        "fall protection",
        "work at height",
        "height safety",
        "fall arrest",
        "edge protection",
        "scaffold",
        "scaffolding",
        "unguarded edge",
    ],
    "Equipment": [
        "equipment",
        "machinery",
        "excavator",
        "truck",
        "wheel loader",
        "machine",
    ],
    "Emergency": [
        "emergency",
        "first aid",
        "emergency preparedness",
        "emergency exit",
        "evacuation",
        "fire safety",
    ],
    "Site Conditions": [
        "housekeeping",
        "walkway",
        "debris",
        "cable management",
        "site conditions",
        "storage",
        "slip",
        "trip",
    ],
    "Training": [
        "training",
        "worker induction",
        "safety training",
        "training records",
    ],
}


# Explicit hazard indicators.
# Equipment presence alone is deliberately excluded.
CATEGORY_HAZARD_KEYWORDS = {
    "PPE": [
        "ppe violation",
        "no helmet",
        "missing helmet",
        "no vest",
        "missing vest",
        "no gloves",
        "missing gloves",
        "no safety shoes",
        "missing safety shoes",
        "without helmet",
        "without vest",
    ],
    "Work at Height": [
        "fall hazard",
        "fall risk",
        "unguarded edge",
        "missing guardrail",
        "unsafe scaffold",
        "unsafe scaffolding",
        "unprotected opening",
        "working at height without protection",
    ],
    "Equipment": [
        "unsafe machinery",
        "equipment malfunction",
        "damaged equipment",
        "unsafe equipment operation",
        "machinery hazard",
        "unsafe vehicle movement",
        "equipment safety violation",
    ],
    "Emergency": [
        "blocked emergency exit",
        "blocked evacuation route",
        "missing emergency equipment",
        "fire hazard",
        "emergency access blocked",
    ],
    "Site Conditions": [
        "poor housekeeping",
        "blocked walkway",
        "debris hazard",
        "trip hazard",
        "slip hazard",
        "exposed cable",
        "unsafe material storage",
    ],
}


DOCUMENTARY_CATEGORIES = {
    "Training",
}


# --------------------------------------------------
# HELPER FUNCTIONS
# --------------------------------------------------

def normalize_text(value: Any) -> str:
    """Normalize text for requirement and hazard matching."""
    return str(value or "").strip().lower()


def get_requirement_category(
    requirement: dict[str, Any],
) -> str | None:
    """Resolve the requirement category."""

    category = normalize_text(requirement.get("category"))

    category_aliases = {
        "ppe": "PPE",
        "personal protective equipment": "PPE",
        "work at height": "Work at Height",
        "height safety": "Work at Height",
        "equipment": "Equipment",
        "machinery": "Equipment",
        "emergency": "Emergency",
        "emergency preparedness": "Emergency",
        "site conditions": "Site Conditions",
        "housekeeping": "Site Conditions",
        "training": "Training",
    }

    if category in category_aliases:
        return category_aliases[category]

    matched = match_requirement(requirement)

    return matched[0] if matched else None


def match_requirement(
    requirement: dict[str, Any],
) -> list[str]:
    """Identify categories supported by a requirement."""

    text = " ".join([
        normalize_text(requirement.get("requirement")),
        normalize_text(requirement.get("category")),
        normalize_text(requirement.get("description")),
    ])

    return [
        category
        for category, keywords in REQUIREMENT_KEYWORDS.items()
        if any(keyword in text for keyword in keywords)
    ]


def get_hazard_text(hazard: dict[str, Any]) -> str:
    """Combine relevant hazard fields for matching."""

    fields = [
        "category",
        "hazard",
        "title",
        "name",
        "description",
        "type",
    ]

    return " ".join(
        normalize_text(hazard.get(field))
        for field in fields
    )


def find_matching_hazards(
    hazards: list[dict[str, Any]],
    category: str,
) -> list[dict[str, Any]]:
    """Find hazards containing explicit indicators for a category."""

    keywords = CATEGORY_HAZARD_KEYWORDS.get(category, [])

    matching = []

    for hazard in hazards:
        hazard_text = get_hazard_text(hazard)

        if any(keyword in hazard_text for keyword in keywords):
            matching.append(hazard)

    return matching


def build_evidence(
    hazards: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Build concise evidence records."""

    return [
        {
            "hazard": hazard.get("hazard") or hazard.get("title"),
            "category": hazard.get("category"),
            "severity": hazard.get("severity"),
            "description": hazard.get("description"),
            "confidence": hazard.get("confidence"),
        }
        for hazard in hazards
    ]


# --------------------------------------------------
# COMPLIANCE AGENT
# --------------------------------------------------

def run_compliance_agent(
    safety_assessment: dict[str, Any],
    requirements: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Evaluate stored compliance requirements against
    available construction-site safety findings.

    This agent provides preliminary assessments only.
    It does not certify legal or regulatory compliance.
    """

    # --------------------------------------------------
    # 1. INPUT VALIDATION
    # --------------------------------------------------

    if not isinstance(safety_assessment, dict):
        raise TypeError(
            "safety_assessment must be a dictionary."
        )

    if not isinstance(requirements, list):
        raise TypeError(
            "requirements must be a list."
        )

    if not all(isinstance(item, dict) for item in requirements):
        raise TypeError(
            "Each requirement must be a dictionary."
        )

    hazards = safety_assessment.get("hazards", [])

    if not isinstance(hazards, list):
        raise TypeError(
            "safety_assessment hazards must be a list."
        )

    if not all(isinstance(item, dict) for item in hazards):
        raise TypeError(
            "Each hazard must be a dictionary."
        )

    # --------------------------------------------------
    # 2. EVALUATE REQUIREMENTS
    # --------------------------------------------------

    evaluated_requirements = []

    for requirement in requirements:

        category = get_requirement_category(requirement)

        matched_categories = (
            [category] if category else []
        )

        requirement_name = (
            requirement.get("requirement")
            or "Unnamed requirement"
        )

        matching_hazards = (
            find_matching_hazards(hazards, category)
            if category
            else []
        )

        if matching_hazards:

            assessment = "Potential Issue"

            evidence = build_evidence(matching_hazards)

            explanation = (
                f"Potential {category} safety concerns were "
                "identified in the inspection findings. "
                "A qualified person must verify the findings."
            )

        elif category in DOCUMENTARY_CATEGORIES:

            assessment = "Insufficient Evidence"
            evidence = []

            explanation = (
                "This requirement depends on training records "
                "or documentary evidence. These cannot be "
                "verified from construction-site images alone."
            )

        else:

            assessment = "Insufficient Evidence"
            evidence = []

            explanation = (
                f"The available visual inspection findings do "
                f"not establish whether this {category or 'compliance'} "
                "requirement is satisfied. Additional evidence "
                "and human review are required."
            )

        evaluated_requirements.append({
            "requirement_id": requirement.get("id"),
            "requirement": requirement_name,
            "category": requirement.get("category"),
            "priority": requirement.get("priority"),
            "assessment": assessment,
            "suggested_status": "Needs Review",
            "matched_categories": matched_categories,
            "evidence": evidence,
            "explanation": explanation,
        })

    # --------------------------------------------------
    # 3. CALCULATE SUMMARY
    # --------------------------------------------------

    potential_issues = sum(
        item["assessment"] == "Potential Issue"
        for item in evaluated_requirements
    )

    insufficient_evidence = sum(
        item["assessment"] == "Insufficient Evidence"
        for item in evaluated_requirements
    )

    recommendations = []

    if potential_issues:
        recommendations.append(
            "Review identified potential safety issues and "
            "verify appropriate corrective actions at the site."
        )

    if insufficient_evidence:
        recommendations.append(
            "Collect additional inspection evidence and "
            "supporting documents for requirements that cannot "
            "be verified through visual inspection."
        )

    if not requirements:
        recommendations.append(
            "No compliance requirements were provided. "
            "Load the project's compliance checklist."
        )

    # --------------------------------------------------
    # 4. FINAL COMPLIANCE ASSESSMENT
    # --------------------------------------------------

    return {
        "agent": "Compliance Agent",
        "status": "completed",
        "assessment_type": "rule_based",
        "total_requirements": len(requirements),
        "potential_issues": potential_issues,
        "insufficient_evidence": insufficient_evidence,
        "evaluated_requirements": evaluated_requirements,
        "recommendations": recommendations,
        "human_review_required": True,
        "compliance_certified": False,
    }
