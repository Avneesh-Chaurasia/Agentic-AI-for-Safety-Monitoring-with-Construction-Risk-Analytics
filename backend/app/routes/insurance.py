from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.routes.auth import get_current_user
from app.services import insurance_service as service

router = APIRouter(prefix="/insurance", tags=["Insurance"])


class InsurancePayload(BaseModel):
    # Frontend sends a flexible case/policy object. The service allowlists
    # fields separately for each record type before writing to the database.
    model_config = ConfigDict(extra="allow")



def _handle_error(exc: Exception) -> None:
    if isinstance(exc, LookupError):
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if isinstance(exc, ValueError):
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    raise HTTPException(status_code=500, detail="Insurance operation failed.") from exc


def _singular(kind: str) -> str:
    return "case" if kind == "cases" else "policy"


def _kind_or_404(kind: str) -> str:
    if kind not in {"cases", "policies"}:
        raise HTTPException(status_code=404, detail="Insurance resource not found.")
    return kind


@router.get("/{kind}/")
def list_insurance_records(
    kind: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    kind = _kind_or_404(kind)
    try:
        return {kind: service.list_records(db, current_user.id, kind)}
    except Exception as exc:
        _handle_error(exc)


@router.post("/{kind}/", status_code=status.HTTP_201_CREATED)
def create_insurance_record(
    kind: str,
    payload: InsurancePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    kind = _kind_or_404(kind)
    try:
        record = service.create_record(db, current_user.id, kind, payload.model_dump())
        return {_singular(kind): record, "message": "Insurance record created."}
    except Exception as exc:
        db.rollback()
        _handle_error(exc)


@router.put("/{kind}/{record_id}")
def update_insurance_record(
    kind: str,
    record_id: int,
    payload: InsurancePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    kind = _kind_or_404(kind)
    try:
        record = service.update_record(db, current_user.id, kind, record_id, payload.model_dump())
        return {_singular(kind): record, "message": "Insurance record updated."}
    except Exception as exc:
        db.rollback()
        _handle_error(exc)


@router.get("/projects/{project_id}/inspections")
def project_insurance_inspections(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Explicit ownership check: never expose another user's project evidence.
    from app.models import Project
    project = db.query(Project).filter(Project.id == project_id, Project.user_id == current_user.id).first()
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found or access denied.")
    try:
        return {"inspections": service.get_inspection_safety_data(db, current_user.id, project_id)}
    except Exception as exc:
        _handle_error(exc)

@router.delete("/{kind}/{record_id}")
def delete_insurance_record(
    kind: str,
    record_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    kind = _kind_or_404(kind)

    try:
        service.delete_record(
            db,
            current_user.id,
            kind,
            record_id
        )

        return {
            "message": "Insurance record deleted successfully."
        }

    except Exception as exc:
        db.rollback()
        _handle_error(exc)