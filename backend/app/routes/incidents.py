from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, Project, InspectionRecord
from app.routes.auth import get_current_user

from models.incident import Incident


router = APIRouter(
    prefix="/incidents",
    tags=["Incidents"],
)


# --------------------------------------------------
# REQUEST SCHEMAS
# --------------------------------------------------

class IncidentCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    site: str = Field(..., min_length=1, max_length=255)
    category: str = Field(..., min_length=1, max_length=100)
    severity: str

    reported_by: str = "Site Safety Team"
    description: Optional[str] = None

    project_id: Optional[int] = None
    inspection_id: Optional[int] = None


class IncidentStatusUpdate(BaseModel):
    status: str


# --------------------------------------------------
# HELPER: VERIFY PROJECT AND INSPECTION OWNERSHIP
# --------------------------------------------------

def validate_incident_relationships(
    db: Session,
    user_id: int,
    project_id: Optional[int],
    inspection_id: Optional[int],
):
    project = None
    inspection = None

    if project_id is not None:
        project = (
            db.query(Project)
            .filter(
                Project.id == project_id,
                Project.user_id == user_id,
            )
            .first()
        )

        if project is None:
            raise HTTPException(
                status_code=404,
                detail="Project not found or access denied.",
            )

    if inspection_id is not None:
        inspection = (
            db.query(InspectionRecord)
            .filter(
                InspectionRecord.id == inspection_id,
                InspectionRecord.user_id == user_id,
            )
            .first()
        )

        if inspection is None:
            raise HTTPException(
                status_code=404,
                detail="Inspection not found or access denied.",
            )

        # Ensure the incident belongs to the inspection's project.
        if project_id is not None and inspection.project_id != project_id:
            raise HTTPException(
                status_code=400,
                detail="Inspection does not belong to the selected project.",
            )

        # Infer project from inspection when not supplied.
        if project_id is None:
            project_id = inspection.project_id

    return project_id


# --------------------------------------------------
# GET ALL INCIDENTS FOR CURRENT USER
# --------------------------------------------------

@router.get("/")
def get_incidents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    records = (
        db.query(Incident)
        .filter(Incident.user_id == current_user.id)
        .order_by(Incident.created_at.desc())
        .all()
    )

    return {
        "total": len(records),
        "incidents": [
            {
                "id": f"INC-{record.id:04d}",
                "database_id": record.id,
                "title": record.title,
                "site": record.site,
                "category": record.category,
                "severity": record.severity,
                "status": record.status,
                "reportedBy": record.reported_by,
                "description": record.description or "",
                "project_id": record.project_id,
                "inspection_id": record.inspection_id,
                "date": (
                    record.created_at.strftime("%b %d, %Y")
                    if record.created_at
                    else None
                ),
            }
            for record in records
        ],
    }


# --------------------------------------------------
# CREATE INCIDENT
# --------------------------------------------------

@router.post("/", status_code=201)
def create_incident(
    payload: IncidentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    allowed_severities = {
        "Critical",
        "High",
        "Medium",
        "Low",
        "Review Required",
    }

    if payload.severity not in allowed_severities:
        raise HTTPException(
            status_code=400,
            detail="Invalid incident severity.",
        )

    project_id = validate_incident_relationships(
        db=db,
        user_id=current_user.id,
        project_id=payload.project_id,
        inspection_id=payload.inspection_id,
    )

    incident = Incident(
        user_id=current_user.id,
        project_id=project_id,
        inspection_id=payload.inspection_id,
        title=payload.title,
        site=payload.site,
        category=payload.category,
        severity=payload.severity,
        reported_by=payload.reported_by,
        description=payload.description,
        status="Open",
    )

    try:
        db.add(incident)
        db.commit()
        db.refresh(incident)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create incident.",
        )

    return {
        "message": "Incident created successfully",
        "id": f"INC-{incident.id:04d}",
        "database_id": incident.id,
        "project_id": incident.project_id,
        "inspection_id": incident.inspection_id,
    }


# --------------------------------------------------
# UPDATE INCIDENT STATUS
# --------------------------------------------------

@router.patch("/{incident_id}/status")
def update_incident_status(
    incident_id: int,
    payload: IncidentStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    allowed_statuses = {
        "Open",
        "Investigating",
        "Resolved",
    }

    if payload.status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid incident status. Choose Open, Investigating, or Resolved.",
        )

    incident = (
        db.query(Incident)
        .filter(
            Incident.id == incident_id,
            Incident.user_id == current_user.id,
        )
        .first()
    )

    if incident is None:
        raise HTTPException(
            status_code=404,
            detail="Incident not found.",
        )

    incident.status = payload.status

    try:
        db.commit()
        db.refresh(incident)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to update incident status.",
        )

    return {
        "message": "Incident status updated successfully",
        "id": f"INC-{incident.id:04d}",
        "status": incident.status,
    }
