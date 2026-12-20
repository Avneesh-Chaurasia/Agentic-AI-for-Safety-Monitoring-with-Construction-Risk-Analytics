
import json
from datetime import date, datetime
from typing import Any

from sqlalchemy.orm import Session

from app.models import InspectionRecord, Project
from models.incident import Incident
from models.compliance import ComplianceRequirement
from models.compliance_assessment import ComplianceAssessment
from models.agent_studio import AgentExecution, AgentExecutionStep


# Maximum records included in one Gemini request.
MAX_PROJECTS = 10
MAX_INSPECTIONS = 15
MAX_INCIDENTS = 15
MAX_COMPLIANCE = 20
MAX_EXECUTIONS = 10
MAX_STEPS = 50

# Avoid  excessive JSON content to Gemini.
MAX_JSON_LENGTH = 5000

def _serialize_date(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value

def _safe_json(value: Any, max_length: int = MAX_JSON_LENGTH):
    """
    Sanitize and compact JSON before sending it to Gemini.

    Keeps useful assessment information while excluding
    images, filesystem paths, credentials and large
    detection payloads.
    """

    blocked_keys = {
        "original_image",
        "annotated_image",
        "original_images",
        "annotated_images",
        "ppe_images",
        "image_path",
        "file_path",
        "report_file_path",
        "report_url",
        "password",
        "password_hash",
        "token",
        "access_token",
        "api_key",
        "bbox",
        "bounding_box",
        "coordinates",
        "image_records",
        "image_results",
        "base64",
    }

    def clean(item, depth=0):
        if depth >= 5:
            return "[Details omitted]"

        if isinstance(item, dict):
            result = {}

            for key, val in item.items():
                normalized_key = str(key).lower()

                if normalized_key in blocked_keys:
                    continue

                if normalized_key.endswith("_path"):
                    continue

                if any(
                    word in normalized_key
                    for word in (
                        "password",
                        "token",
                        "secret",
                        "api_key",
                    )
                ):
                    continue

                # Keep detection summaries, but not every
                # individual bounding-box prediction.
                if normalized_key in {
                    "detections",
                    "detection_results",
                    "raw_detections",
                }:
                    if isinstance(val, list):
                        result["detection_count"] = len(val)
                    continue

                result[str(key)] = clean(val, depth + 1)

            return result

        if isinstance(item, list):
            return [
                clean(value, depth + 1)
                for value in item[:10]
            ]

        if isinstance(item, (datetime, date)):
            return item.isoformat()

        if isinstance(item, str):
            return item[:500]

        if isinstance(item, (int, float, bool)) or item is None:
            return item

        return str(item)[:500]

    cleaned = clean(value)

    try:
        serialized = json.dumps(
            cleaned,
            ensure_ascii=False,
            default=str,
        )

        if len(serialized) <= max_length:
            return cleaned

        return {
            "summary": "Content shortened to fit the AI context limit.",
            "preview": serialized[:max_length],
        }

    except (TypeError, ValueError):
        return {
            "summary": "Structured content could not be serialized."
        }

def _project_to_dict(project: Project):
    return {
        "id": project.id,
        "name": project.name,
        "project_code": project.project_code,
        "description": project.description,
        "type": project.type,
        "manager": project.manager,
        "workers": project.workers,
        "site_address": project.site_address,
        "city": project.city,
        "state": project.state,
        "status": project.status,
        "start_date": project.start_date,
        "due_date": project.due_date,
        "project_budget": project.project_budget,
    }


def _inspection_to_dict(inspection: InspectionRecord):
    return {
        "id": inspection.id,
        "project_id": inspection.project_id,
        "inspection_name": inspection.inspection_name,
        "location": inspection.location,
        "risk_score": inspection.risk_score,
        "risk_level": inspection.risk_level,
        "status": inspection.status,
        "detections": _safe_json(inspection.detections),
        "recommendations": _safe_json(inspection.recommendations),
        "safety_assessment": _safe_json(inspection.safety_assessment),
        "notes": inspection.notes,
        "created_at": _serialize_date(inspection.created_at),
    }


def _incident_to_dict(incident: Incident):
    return {
        "id": incident.id,
        "project_id": incident.project_id,
        "inspection_id": incident.inspection_id,
        "title": incident.title,
        "site": incident.site,
        "category": incident.category,
        "severity": incident.severity,
        "status": incident.status,
        "reported_by": incident.reported_by,
        "description": incident.description,
        "created_at": _serialize_date(incident.created_at),
    }


def _compliance_to_dict(
    assessment: ComplianceAssessment,
    requirement: ComplianceRequirement,
):
    return {
        "assessment_id": assessment.id,
        "project_id": assessment.project_id,
        "inspection_id": assessment.inspection_id,
        "requirement": requirement.requirement,
        "category": requirement.category,
        "requirement_description": requirement.description,
        "assessment": assessment.assessment,
        "suggested_status": assessment.suggested_status,
        "priority": assessment.priority,
        "matched_categories": _safe_json(assessment.matched_categories),
        "evidence": _safe_json(assessment.evidence),
        "explanation": assessment.explanation,
        "created_at": _serialize_date(assessment.created_at),
    }


def _execution_to_dict(execution: AgentExecution):
    return {
        "id": execution.id,
        "project_id": execution.project_id,
        "execution_name": execution.execution_name,
        "location": execution.location,
        "execution_mode": execution.execution_mode,
        "selected_agents": _safe_json(execution.selected_agents),
        "supporting_agents": _safe_json(execution.supporting_agents),
        "status": execution.status,
        "error_message": execution.error_message,
        "image_count": execution.image_count,
        "workflow_results": _safe_json(execution.workflow_results),
        "inspection_report": _safe_json(execution.inspection_report),
        "started_at": _serialize_date(execution.started_at),
        "completed_at": _serialize_date(execution.completed_at),
        "created_at": _serialize_date(execution.created_at),
    }


def _step_to_dict(step: AgentExecutionStep):
    return {
        "execution_id": step.execution_id,
        "agent_name": step.agent_name,
        "display_name": step.display_name,
        "sequence": step.sequence,
        "status": step.status,
        "input_data": _safe_json(step.input_data),
        "output_data": _safe_json(step.output_data),
        "error_message": step.error_message,
        "started_at": _serialize_date(step.started_at),
        "completed_at": _serialize_date(step.completed_at),
    }


def build_chat_context(
    db: Session,
    user_id: int,
    project_id: int | None = None,
) -> dict:
    """
    Build workspace context exclusively from records belonging
    to the authenticated user.

    If project_id is supplied, verify that the project belongs
    to the authenticated user before retrieving its records.

    If project_id is None, retrieve a limited overview of the
    user's workspace.
    """

    # --------------------------------------------------
    # 1. Verify project ownership
    # --------------------------------------------------

    project_query = db.query(Project).filter(
        Project.user_id == user_id
    )

    if project_id is not None:
        project_query = project_query.filter(
            Project.id == project_id
        )

    projects = (
        project_query
        .order_by(Project.id.desc())
        .limit(MAX_PROJECTS)
        .all()
    )

    if project_id is not None and not projects:
        raise ValueError("Project not found or access denied.")

    authorized_project_ids = [p.id for p in projects]

    # --------------------------------------------------
    # 2. Retrieve inspections
    # --------------------------------------------------

    inspections_query = db.query(InspectionRecord).filter(
        InspectionRecord.user_id == user_id
    )

    if project_id is not None:
        inspections_query = inspections_query.filter(
            InspectionRecord.project_id == project_id
        )

    inspections = (
        inspections_query
        .order_by(InspectionRecord.created_at.desc())
        .limit(MAX_INSPECTIONS)
        .all()
    )

    # --------------------------------------------------
    # 3. Retrieve incidents
    # --------------------------------------------------

    incidents_query = db.query(Incident).filter(
        Incident.user_id == user_id
    )

    if project_id is not None:
        incidents_query = incidents_query.filter(
            Incident.project_id == project_id
        )

    incidents = (
        incidents_query
        .order_by(Incident.created_at.desc())
        .limit(MAX_INCIDENTS)
        .all()
    )

    # --------------------------------------------------
    # 4. Retrieve compliance assessments
    # --------------------------------------------------

    compliance_query = (
        db.query(ComplianceAssessment, ComplianceRequirement)
        .join(
            ComplianceRequirement,
            ComplianceAssessment.requirement_id
            == ComplianceRequirement.id,
        )
        .filter(ComplianceAssessment.user_id == user_id)
    )

    if project_id is not None:
        compliance_query = compliance_query.filter(
            ComplianceAssessment.project_id == project_id
        )

    compliance_records = (
        compliance_query
        .order_by(ComplianceAssessment.created_at.desc())
        .limit(MAX_COMPLIANCE)
        .all()
    )

    # --------------------------------------------------
    # 5. Retrieve agent executions
    # --------------------------------------------------

    executions_query = db.query(AgentExecution).filter(
        AgentExecution.user_id == user_id
    )

    if project_id is not None:
        executions_query = executions_query.filter(
            AgentExecution.project_id == project_id
        )

    executions = (
        executions_query
        .order_by(AgentExecution.created_at.desc())
        .limit(MAX_EXECUTIONS)
        .all()
    )

    execution_ids = [execution.id for execution in executions]

    # Steps are retrieved only for authorized executions.
    steps = []

    if execution_ids:
        steps = (
            db.query(AgentExecutionStep)
            .filter(
                AgentExecutionStep.execution_id.in_(execution_ids)
            )
            .order_by(
                AgentExecutionStep.execution_id,
                AgentExecutionStep.sequence,
            )
            .limit(MAX_STEPS)
            .all()
        )

    # --------------------------------------------------
    # 6. Return structured context
    # --------------------------------------------------

    return {
        "scope": (
            "specific_project"
            if project_id is not None
            else "user_workspace"
        ),
        "project_id": project_id,
        "projects": [
            _project_to_dict(project)
            for project in projects
        ],
        "inspections": [
            _inspection_to_dict(inspection)
            for inspection in inspections
        ],
        "incidents": [
            _incident_to_dict(incident)
            for incident in incidents
        ],
        "compliance_assessments": [
            _compliance_to_dict(assessment, requirement)
            for assessment, requirement in compliance_records
        ],
        "agent_executions": [
            _execution_to_dict(execution)
            for execution in executions
        ],
        "agent_execution_steps": [
            _step_to_dict(step)
            for step in steps
        ],
        "record_counts": {
            "projects": len(projects),
            "inspections": len(inspections),
            "incidents": len(incidents),
            "compliance_assessments": len(compliance_records),
            "agent_executions": len(executions),
            "agent_execution_steps": len(steps),
        },
    }
