
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Project, InspectionRecord, User
from app.routes.auth import get_current_user

from models.compliance import ComplianceRequirement
from models.compliance_assessment import ComplianceAssessment

router = APIRouter(
    prefix="/compliance",
    tags=["Compliance"]
)


# --------------------------------------------------
# REQUEST SCHEMA
# --------------------------------------------------

class StatusUpdate(BaseModel):
    status: str
    inspection_id: int = Field(..., gt=0)
    project_id: Optional[int] = Field(default=None, gt=0)


VALID_STATUSES = [
    "Compliant",
    "Pending",
    "Needs Review",
    "Resolved",
]


# --------------------------------------------------
# GET COMPLIANCE REQUIREMENTS
# --------------------------------------------------

@router.get("/")
def get_requirements(
    project_id: Optional[int] = Query(default=None),
    inspection_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    # Validate project ownership when supplied.
    if project_id is not None:
        project = (
            db.query(Project)
            .filter(
                Project.id == project_id,
                Project.user_id == current_user.id
            )
            .first()
        )

        if not project:
            raise HTTPException(
                status_code=404,
                detail="Project not found"
            )

    # Validate inspection ownership when supplied.
    if inspection_id is not None:
        inspection = (
            db.query(InspectionRecord)
            .filter(
                InspectionRecord.id == inspection_id,
                InspectionRecord.user_id == current_user.id
            )
            .first()
        )

        if not inspection:
            raise HTTPException(
                status_code=404,
                detail="Inspection not found"
            )

        if (
            project_id is not None
            and inspection.project_id != project_id
        ):
            raise HTTPException(
                status_code=400,
                detail="Inspection does not belong to this project"
            )

    records = (
        db.query(ComplianceRequirement)
        .order_by(ComplianceRequirement.id.asc())
        .all()
    )

    # Fetch assessments belonging to this user and inspection.
    assessments = {}

    if inspection_id is not None:
        assessment_records = (
            db.query(ComplianceAssessment)
            .filter(
                ComplianceAssessment.user_id == current_user.id,
                ComplianceAssessment.inspection_id == inspection_id
            )
            .all()
        )

        assessments = {
            item.requirement_id: item
            for item in assessment_records
        }

    requirements = []

    for item in records:
        assessment = assessments.get(item.id)

        # Prefer the inspection-specific assessment.
        status = (
            assessment.suggested_status
            if assessment and assessment.suggested_status
            else item.status
        )

        requirements.append({
            "id": item.id,
            "requirement": item.requirement,
            "category": item.category,
            "description": item.description or "",
            "status": status,
            "priority": (
                assessment.priority
                if assessment
                else item.priority
            ),
            "dueDate": item.due_date,
            "assessment": (
                assessment.assessment
                if assessment
                else None
            ),
            "explanation": (
                assessment.explanation
                if assessment
                else None
            ),
            "evidence": (
                assessment.evidence
                if assessment
                else []
            )
        })

    return {
        "total": len(requirements),
        "project_id": project_id,
        "inspection_id": inspection_id,
        "requirements": requirements
    }

@router.get("/inspections/{inspection_id}/assessments")
def get_inspection_compliance_assessments(
    inspection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inspection = (
        db.query(InspectionRecord)
        .filter(
            InspectionRecord.id == inspection_id,
            InspectionRecord.user_id == current_user.id,
        )
        .first()
    )

    if inspection is None:
        raise HTTPException(
            status_code=404,
            detail="Inspection not found.",
        )

    records = (
        db.query(ComplianceAssessment)
        .filter(
            ComplianceAssessment.inspection_id == inspection_id,
            ComplianceAssessment.user_id == current_user.id,
        )
        .order_by(ComplianceAssessment.id.asc())
        .all()
    )

    return {
        "inspection_id": inspection_id,
        "project_id": inspection.project_id,
        "total": len(records),
        "assessments": [
            {
                "id": record.id,
                "requirement_id": record.requirement_id,
                "assessment": record.assessment,
                "suggested_status": record.suggested_status,
                "priority": record.priority,
                "matched_categories": record.matched_categories or [],
                "evidence": record.evidence or [],
                "explanation": record.explanation,
                "created_at": (
                    record.created_at.isoformat()
                    if record.created_at else None
                ),
            }
            for record in records
        ],
    }

# --------------------------------------------------
# UPDATE INSPECTION-SPECIFIC COMPLIANCE STATUS
# --------------------------------------------------

@router.patch("/{requirement_id}/status")
def update_requirement_status(
    requirement_id: int,
    payload: StatusUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    if payload.status not in VALID_STATUSES:
        raise HTTPException(
            status_code=400,
            detail="Invalid compliance status"
        )

    # Check whether the requirement exists.
    requirement = (
        db.query(ComplianceRequirement)
        .filter(
            ComplianceRequirement.id == requirement_id
        )
        .first()
    )

    if not requirement:
        raise HTTPException(
            status_code=404,
            detail="Compliance requirement not found"
        )

    # Validate inspection ownership.
    inspection = (
        db.query(InspectionRecord)
        .filter(
            InspectionRecord.id == payload.inspection_id,
            InspectionRecord.user_id == current_user.id
        )
        .first()
    )

    if not inspection:
        raise HTTPException(
            status_code=404,
            detail="Inspection not found"
        )

    # Validate project relationship and ownership.
    if payload.project_id is not None:
        project = (
            db.query(Project)
            .filter(
                Project.id == payload.project_id,
                Project.user_id == current_user.id
            )
            .first()
        )

        if not project:
            raise HTTPException(
                status_code=404,
                detail="Project not found"
            )

        if inspection.project_id != project.id:
            raise HTTPException(
                status_code=400,
                detail="Inspection does not belong to this project"
            )

    # Find an existing assessment for this inspection.
    assessment = (
        db.query(ComplianceAssessment)
        .filter(
            ComplianceAssessment.user_id == current_user.id,
            ComplianceAssessment.inspection_id == inspection.id,
            ComplianceAssessment.requirement_id == requirement.id
        )
        .first()
    )

    try:
        if assessment:
            assessment.assessment = (
                "Human Verified Compliant"
                if payload.status == "Compliant"
                else payload.status
            )
            assessment.suggested_status = payload.status
            assessment.explanation = (
                "Status manually updated by an authorized user."
            )

        else:
            assessment = ComplianceAssessment(
                user_id=current_user.id,
                project_id=inspection.project_id,
                inspection_id=inspection.id,
                requirement_id=requirement.id,
                assessment=(
                    "Human Verified Compliant"
                    if payload.status == "Compliant"
                    else payload.status
                ),
                suggested_status=payload.status,
                priority=requirement.priority,
                matched_categories=[],
                evidence=[],
                explanation=(
                    "Status manually updated by an authorized user."
                )
            )

            db.add(assessment)

        db.commit()
        db.refresh(assessment)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to update compliance assessment"
        )

    return {
        "message": "Compliance status updated successfully",
        "requirement_id": requirement.id,
        "inspection_id": inspection.id,
        "project_id": inspection.project_id,
        "status": assessment.suggested_status,
        "assessment": assessment.assessment
    }
