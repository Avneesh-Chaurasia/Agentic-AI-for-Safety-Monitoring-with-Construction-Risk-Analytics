from __future__ import annotations

from datetime import datetime, date, timezone
from typing import Any

from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text, JSON
from sqlalchemy.orm import Session

from app.database import Base, engine
from app.models import Project, InspectionRecord


class InsurancePolicy(Base):
    __tablename__ = "insurance_policies"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=False, index=True)
    project_id = Column(Integer, nullable=True, index=True)
    project_name = Column(String(255), nullable=False, default="")
    name = Column(String(255), nullable=False)
    insurer = Column(String(255), nullable=False, default="")
    policy_number = Column(String(120), nullable=False, default="")
    coverage_type = Column(String(120), nullable=False, default="")
    expiry_date = Column(String(10), nullable=True)
    coverage_amount = Column(Float, nullable=True)
    premium = Column(Float, nullable=True)
    archived = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)


class InsuranceCase(Base):
    __tablename__ = "insurance_cases"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=False, index=True)
    project_id = Column(Integer, nullable=False, index=True)
    project_name = Column(String(255), nullable=False, default="")
    case_type = Column(String(40), nullable=False)
    case_name = Column(String(255), nullable=False)
    incident_date = Column(String(10), nullable=False)
    description = Column(Text, nullable=True)
    inspection_id = Column(Integer, nullable=True, index=True)
    inspection_name = Column(String(255), nullable=False, default="")
    site_risk = Column(String(40), nullable=False, default="")
    hazard_count = Column(Integer, nullable=True)
    employee_ref = Column(String(120), nullable=False, default="")
    injury_type = Column(String(120), nullable=False, default="")
    severity = Column(String(40), nullable=False, default="")
    workdays_lost = Column(Float, nullable=True)
    policy_id = Column(Integer, nullable=True, index=True)
    selected_safety_policy_codes = Column(JSON, nullable=False, default=list,)
    claim_status = Column(String(40), nullable=False, default="")
    claim_reference = Column(String(120), nullable=True)
    estimated_claim = Column(Float, nullable=True)
    actual_expense = Column(Float, nullable=True)
    insurer_paid = Column(Float, nullable=True)
    company_paid = Column(Float, nullable=True)
    archived = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)


# Create only these two insurance tables. Existing app tables and migrations
# remain controlled by the main application.
InsurancePolicy.__table__.create(bind=engine, checkfirst=True)
InsuranceCase.__table__.create(bind=engine, checkfirst=True)

POLICY_FIELDS = {
    "project_id", "project_name", "name", "insurer", "policy_number",
    "coverage_type", "expiry_date", "coverage_amount", "premium", "archived",
}
CASE_FIELDS = {
    "project_id", "project_name", "case_type", "case_name", "incident_date",
    "description", "inspection_id", "inspection_name", "site_risk",
    "hazard_count", "employee_ref", "injury_type", "severity", "workdays_lost",
    "policy_id", "selected_safety_policy_codes", "claim_status", "claim_reference", "estimated_claim",
    "actual_expense", "insurer_paid", "company_paid", "archived",
}
NUMERIC_FIELDS = {
    "coverage_amount", "premium", "hazard_count", "workdays_lost",
    "estimated_claim", "actual_expense", "insurer_paid", "company_paid",
}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _date_string(value: Any, field: str, required: bool = False) -> str | None:
    if value in (None, ""):
        if required:
            raise ValueError(f"{field} is required.")
        return None
    text = str(value)[:10]
    try:
        date.fromisoformat(text)
    except ValueError as exc:
        raise ValueError(f"{field} must be a valid YYYY-MM-DD date.") from exc
    return text

def delete_record(
    db: Session,
    user_id: int,
    kind: str,
    record_id: int
) -> None:
    model = InsurancePolicy if kind == "policies" else InsuranceCase

    record = (
        db.query(model)
        .filter(
            model.id == record_id,
            model.user_id == user_id
        )
        .first()
    )

    if record is None:
        raise LookupError("Insurance record not found.")

    db.delete(record)
    db.commit()

def _clean_payload(payload: dict[str, Any], allowed: set[str]) -> dict[str, Any]:
    cleaned = {k: v for k, v in payload.items() if k in allowed}
    for key in NUMERIC_FIELDS.intersection(cleaned):
        value = cleaned[key]
        if value in (None, ""):
            cleaned[key] = None
            continue
        try:
            number = float(value)
        except (TypeError, ValueError) as exc:
            raise ValueError(f"{key} must be a number.") from exc
        if number < 0:
            raise ValueError(f"{key} cannot be negative.")
        cleaned[key] = int(number) if key == "hazard_count" and number.is_integer() else number
    if "archived" in cleaned:
        value = cleaned["archived"]

        if isinstance(value, str):
            cleaned["archived"] = value.strip().lower() in {
                "true", "1", "yes"
            }
        else:
            cleaned["archived"] = bool(value)
    if "expiry_date" in cleaned:
        cleaned["expiry_date"] = _date_string(cleaned["expiry_date"], "expiry_date")
    if "incident_date" in cleaned:
        cleaned["incident_date"] = _date_string(cleaned["incident_date"], "incident_date", True)
    if "selected_safety_policy_codes" in cleaned:
        codes = cleaned["selected_safety_policy_codes"]

        if codes is None:
            cleaned["selected_safety_policy_codes"] = []
        elif not isinstance(codes, list):
            raise ValueError(
                "selected_safety_policy_codes must be a list."
            )
        else:
            cleaned["selected_safety_policy_codes"] = list(
                dict.fromkeys(
                    str(code).strip()
                    for code in codes
                    if str(code).strip()
                )
            )
    return cleaned


def _owned_project(db: Session, user_id: int, project_id: Any) -> Project | None:
    if project_id in (None, ""):
        return None
    try:
        project_id = int(project_id)
    except (TypeError, ValueError) as exc:
        raise ValueError("project_id must be a valid project ID.") from exc
    project = db.query(Project).filter(Project.id == project_id, Project.user_id == user_id).first()
    if project is None:
        raise ValueError("Project not found or access denied.")
    return project


def _owned_inspection(db: Session, user_id: int, inspection_id: Any, project_id: int) -> InspectionRecord | None:
    if inspection_id in (None, ""):
        return None
    try:
        inspection_id = int(inspection_id)
    except (TypeError, ValueError) as exc:
        raise ValueError("inspection_id must be a valid inspection ID.") from exc
    inspection = db.query(InspectionRecord).filter(
        InspectionRecord.id == inspection_id,
        InspectionRecord.user_id == user_id,
        InspectionRecord.project_id == project_id,
    ).first()
    if inspection is None:
        raise ValueError("Inspection must belong to the selected project and your account.")
    return inspection


def _record_dict(record: Any) -> dict[str, Any]:
    result = {column.name: getattr(record, column.name) for column in record.__table__.columns}
    for key in ("created_at", "updated_at"):
        value = result.get(key)
        result[key] = value.isoformat() if value else None
    return result


def list_records(db: Session, user_id: int, kind: str) -> list[dict[str, Any]]:
    model = InsurancePolicy if kind == "policies" else InsuranceCase
    records = db.query(model).filter(model.user_id == user_id).order_by(model.created_at.desc(), model.id.desc()).all()
    return [_record_dict(item) for item in records]


def create_record(db: Session, user_id: int, kind: str, raw_payload: dict[str, Any]) -> dict[str, Any]:
    model = InsurancePolicy if kind == "policies" else InsuranceCase
    allowed = POLICY_FIELDS if kind == "policies" else CASE_FIELDS
    data = _clean_payload(raw_payload, allowed)

    project = _owned_project(db, user_id, data.get("project_id"))
    if kind == "cases" and project is None:
        raise ValueError("A case must be linked to a project.")
    if project:
        data["project_id"] = project.id
        data["project_name"] = getattr(project, "name", "") or ""

    if kind == "cases":
        if not data.get("case_type") or not data.get("case_name"):
            raise ValueError("case_type and case_name are required.")
        inspection = _owned_inspection(db, user_id, data.get("inspection_id"), project.id)
        if inspection:
            data["inspection_id"] = inspection.id
            data["inspection_name"] = getattr(inspection, "inspection_name", None) or data.get("inspection_name", "")
            data.setdefault("site_risk", getattr(inspection, "risk_level", "") or "")
        policy_id = data.get("policy_id")
        if policy_id not in (None, ""):
            policy = db.query(InsurancePolicy).filter(InsurancePolicy.id == int(policy_id), InsurancePolicy.user_id == user_id).first()
            if not policy:
                raise ValueError("Policy not found or access denied.")
            if policy.project_id not in (None, project.id):
                raise ValueError("The selected policy belongs to another project.")
            data["policy_id"] = policy.id

    record = model(user_id=user_id, **data)
    record.created_at = _utcnow()
    record.updated_at = _utcnow()
    db.add(record)
    db.commit()
    db.refresh(record)
    return _record_dict(record)


def update_record(db: Session, user_id: int, kind: str, record_id: int, raw_payload: dict[str, Any]) -> dict[str, Any]:
    model = InsurancePolicy if kind == "policies" else InsuranceCase
    allowed = POLICY_FIELDS if kind == "policies" else CASE_FIELDS
    record = db.query(model).filter(model.id == record_id, model.user_id == user_id).first()
    if record is None:
        raise LookupError("Insurance record not found.")
    data = _clean_payload(raw_payload, allowed)

    project_id = data.get("project_id", record.project_id)
    project = _owned_project(db, user_id, project_id)
    if kind == "cases" and project is None:
        raise ValueError("A case must be linked to a project.")
    if project:
        data["project_id"] = project.id
        data["project_name"] = getattr(project, "name", "") or ""

    if kind == "cases":
        inspection_id = data.get("inspection_id", record.inspection_id)
        if inspection_id not in (None, ""):
            inspection = _owned_inspection(db, user_id, inspection_id, project.id)
            data["inspection_id"] = inspection.id
            data["inspection_name"] = getattr(inspection, "inspection_name", None) or data.get("inspection_name", record.inspection_name or "")
        policy_id = data.get("policy_id", record.policy_id)
        if policy_id not in (None, ""):
            policy = db.query(InsurancePolicy).filter(InsurancePolicy.id == int(policy_id), InsurancePolicy.user_id == user_id).first()
            if not policy:
                raise ValueError("Policy not found or access denied.")
            if policy.project_id not in (None, project.id):
                raise ValueError("The selected policy belongs to another project.")
            data["policy_id"] = policy.id

    for key, value in data.items():
        setattr(record, key, value)
    record.updated_at = _utcnow()
    db.commit()
    db.refresh(record)
    return _record_dict(record)


def get_inspection_safety_data(db: Session, user_id: int, project_id: int) -> list[dict[str, Any]]:
    """Return inspection evidence owned by the user for the selected project."""
    inspections = db.query(InspectionRecord).filter(
        InspectionRecord.user_id == user_id,
        InspectionRecord.project_id == project_id,
    ).order_by(InspectionRecord.id.desc()).all()
    output = []
    for item in inspections:
        safety = getattr(item, "safety_assessment", None) or {}
        if not isinstance(safety, dict):
            safety = {}
        risk = safety.get("risk_assessment") or safety.get("risk") or {}
        hazards = safety.get("hazards") or (safety.get("hazard_analysis") or {}).get("hazards") or []
        output.append({
            "id": item.id,
            "project_id": item.project_id,
            "inspection_name": getattr(item, "inspection_name", None) or f"Inspection #{item.id}",
            "created_at": getattr(item, "created_at", None).isoformat() if getattr(item, "created_at", None) else None,
            "risk_level": risk.get("risk_level") or risk.get("risk_classification") or getattr(item, "risk_level", None),
            "risk_score": risk.get("risk_score") or getattr(item, "risk_score", None),
            "hazard_count": len(hazards) if isinstance(hazards, list) else 0,
        })
    return output
