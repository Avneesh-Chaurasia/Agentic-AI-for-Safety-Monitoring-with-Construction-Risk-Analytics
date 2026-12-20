from pathlib import Path
import json
import logging
from fastapi import (
    APIRouter,
    Body,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    Response,
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.routes.auth import get_current_user
from app.database import get_db
from app.models import InspectionRecord, Project, User
from app.agents.graph import run_safety_graph
from app.agents.routing_agents import get_execution_plan
from models.compliance import ComplianceRequirement
from models.compliance_assessment import ComplianceAssessment
from models.incident import Incident


router = APIRouter(prefix="/inspections", tags=["Inspections"])
BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIR = BASE_DIR / "uploads"
PROJECT_STORAGE_DIR = BASE_DIR / "project"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_IMAGES = 10
logger = logging.getLogger(__name__)

# --------------------------------------------------
# STORAGE HELPERS
# --------------------------------------------------
def get_inspection_storage(project_id: int | None):
    """Create and return the storage directory for an inspection."""
    if project_id is not None:
        project_dir = PROJECT_STORAGE_DIR / str(project_id)
        storage_dir = project_dir / "safety_check"
        (project_dir / "safety_check").mkdir(
            parents=True, exist_ok=True
        )
        (project_dir / "compliance").mkdir(
            parents=True, exist_ok=True
        )
        (project_dir / "reports").mkdir(
            parents=True, exist_ok=True
        )

    else:
        storage_dir = UPLOAD_DIR / "safety_check"
        storage_dir.mkdir(parents=True, exist_ok=True)
    return storage_dir


def get_workflow_results(inspection: InspectionRecord) -> dict:
    """Safely retrieve persisted workflow results."""
    assessment = inspection.safety_assessment or {}
    if not isinstance(assessment, dict):
        return {}
    workflow = assessment.get("workflow_results", {})
    return workflow if isinstance(workflow, dict) else {}


def get_image_records(inspection: InspectionRecord) -> list[dict]:
    """
    Return image metadata for this inspection.
    Older single-image inspections do not have image_records,
    so a compatible first-image record is constructed.
    """
    workflow = get_workflow_results(inspection)
    records = workflow.get("image_records")
    if isinstance(records, list) and records:
        return [
            item for item in records
            if isinstance(item, dict)
        ]

    if not inspection.original_image:
        return []

    detection = workflow.get("detection_agent", {})
    ppe_result = (
        detection.get("ppe_detection", {})
        if isinstance(detection, dict)
        else {}
    )

    ppe_filename = (
        ppe_result.get("annotated_image")
        if isinstance(ppe_result, dict)
        else None
    )

    ppe_relative = None
    if ppe_filename:
        ppe_name = Path(str(ppe_filename)).name
        ppe_relative = str(
            Path(inspection.original_image).parent / ppe_name
        )

    return [{
        "index": 0,
        "filename": Path(inspection.original_image).name,
        "original_image": inspection.original_image,
        "annotated_image": inspection.annotated_image,
        "ppe_annotated_image": ppe_relative,
    }]


def safe_backend_path(relative_path: str | None) -> Path | None:
    """Resolve a stored path while preventing directory traversal."""
    if not relative_path:
        return None

    candidate = (BASE_DIR / relative_path).resolve()
    if not candidate.is_relative_to(BASE_DIR.resolve()):
        return None
    return candidate


def build_image_urls(
    inspection_id: int,
    image_records: list[dict],
) -> list[dict]:
    """Build image URLs for all images in an inspection."""
    result = []
    for index, record in enumerate(image_records):
        result.append({
            "index": index,
            "filename": record.get("filename"),
            "original_image_url": (
                f"/api/inspections/{inspection_id}/images/{index}/original"
            ),
            "annotated_image_url": (
                f"/api/inspections/{inspection_id}/images/{index}/annotated"
                if record.get("annotated_image")
                else None
            ),
            "ppe_annotated_image_url": (
                f"/api/inspections/{inspection_id}/images/{index}/ppe"
                if record.get("ppe_annotated_image")
                else None
            ),
            "total_detections": record.get("total_detections", 0),
        })

    return result


def consolidate_ppe_alerts(alert_result: dict) -> dict:
    """
    Consolidate repeated PPE violation alerts and count
    the number of affected workers.
    """
    if not isinstance(alert_result, dict):
        return {}

    alerts = alert_result.get("alerts", [])

    if not isinstance(alerts, list):
        return alert_result

    ppe_hazards = {
        "missing helmet",
        "missing safety vest",
        "missing safety mask",
        "missing safety goggles",
        "missing safety gloves",
        "missing safety boots",
    }

    grouped_alerts = []
    grouped = {}

    for alert in alerts:
        if not isinstance(alert, dict):
            continue

        hazard_name = str(
            alert.get("hazard") or ""
        ).strip()

        normalized_hazard = hazard_name.lower()

        # Only consolidate recognized PPE violations.
        # Keep overall risk and other alerts unchanged.
        if normalized_hazard not in ppe_hazards:
            grouped_alerts.append(alert)
            continue

        if normalized_hazard not in grouped:
            grouped[normalized_hazard] = {
                **alert,
                "affected_workers": 1,
            }
            grouped_alerts.append(
                grouped[normalized_hazard]
            )

        else:
            existing = grouped[normalized_hazard]
            existing["affected_workers"] += 1

    # Update descriptions for consolidated violations.
    for hazard_key, alert in grouped.items():
        count = alert["affected_workers"]
        hazard_name = alert["hazard"]

        alert["description"] = (
            f"{count} worker(s) detected with {hazard_name.lower()}. "
            "Verify each finding and ensure the required "
            "personal protective equipment is provided."
        )

        alert["is_grouped"] = count > 1

    # Recalculate alert totals and priority summary.
    priority_summary = {
        "Critical": 0,
        "High": 0,
        "Medium": 0,
        "Low": 0,
        "Review Required": 0,
    }

    for alert in grouped_alerts:
        priority = alert.get("priority")

        if priority in priority_summary:
            priority_summary[priority] += 1

    alert_result["alerts"] = grouped_alerts
    alert_result["total_alerts"] = len(grouped_alerts)
    alert_result["alert_summary"] = priority_summary

    alert_result["total_affected_workers"] = sum(
        alert["affected_workers"]
        for alert in grouped.values()
    )

    return alert_result

def get_report_path(inspection: InspectionRecord) -> Path:
    """Return the expected consolidated report path."""
    reports_dir = (
        PROJECT_STORAGE_DIR / str(inspection.project_id) / "reports"
        if inspection.project_id is not None
        else UPLOAD_DIR / "reports"
    )

    return (
        reports_dir / f"inspection_{inspection.id}.json"
    ).resolve()


def get_inspection_image_path(
    inspection: InspectionRecord,
    image_index: int,
    image_type: str,
) -> Path | None:
    """Resolve an original, annotated, or PPE image for an inspection."""
    records = get_image_records(inspection)
    if image_index < 0 or image_index >= len(records):
        return None
    record = records[image_index]
    if image_type == "original":
        relative_path = record.get("original_image")
    elif image_type == "annotated":
        relative_path = record.get("annotated_image")
    elif image_type == "ppe":
        relative_path = record.get("ppe_annotated_image")
    else:
        raise HTTPException(
            status_code=400,
            detail="Invalid image type. Choose original, annotated, or ppe.",
        )
    return safe_backend_path(relative_path)

# --------------------------------------------------
# UPLOAD AND EXECUTE INSPECTION
# --------------------------------------------------
@router.post("/upload")
async def upload_inspection_image(
    files: list[UploadFile] = File(...),
    file: UploadFile | None = File(None),
    inspection_name: str | None = Form(None),
    project_id: int | None = Form(None),
    location: str | None = Form(None),
    notes: str | None = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    execution_mode: str = Form("all"),
    selected_agents: str | None = Form(None),
):
    """
    Create one inspection from one or more images.
    All images are detected individually, then consolidated
    into one LangGraph execution and one final report.
    """
    files = files or ([file] if file is not None else [])
    created_paths: list[Path] = []
    report_path: Path | None = None
    try:
        # -----------------------------------------------
        # VALIDATE PROJECT OWNERSHIP
        # -----------------------------------------------
        project = None
        if project_id is not None:
            project = (
                db.query(Project)
                .filter(
                    Project.id == project_id,
                    Project.user_id == current_user.id,
                )
                .first()
            )
            if project is None:
                raise HTTPException(
                    status_code=404,
                    detail="Project not found or access denied.",
                )
        # -----------------------------------------------
        # VALIDATE UPLOADS
        # -----------------------------------------------
        if not files:
            raise HTTPException(
                status_code=400,
                detail="Upload at least one image.",
            )
        if len(files) > MAX_IMAGES:
            raise HTTPException(
                status_code=400,
                detail=f"Maximum {MAX_IMAGES} images allowed.",
            )
        uploaded_contents: list[tuple[str, str, bytes]] = []
        for index, uploaded_file in enumerate(files):
            if not uploaded_file.filename:
                raise HTTPException(
                    status_code=400,
                    detail=f"Image {index + 1} has no filename.",
                )
            extension = Path(
                uploaded_file.filename
            ).suffix.lower()
            if extension not in ALLOWED_EXTENSIONS:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        "Upload JPG, JPEG, PNG, or WEBP images only."
                    ),
                )
            content = await uploaded_file.read(MAX_FILE_SIZE + 1)
            if not content:
                raise HTTPException(
                    status_code=400,
                    detail=f"Image {index + 1} is empty.",
                )
            if len(content) > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=413,
                    detail=(
                        f"Image {index + 1} exceeds the 10 MB limit."
                    ),
                )
            uploaded_contents.append((
                uploaded_file.filename,
                extension,
                content,
            ))

        # -----------------------------------------------
        # PARSE AND VALIDATE AGENT SELECTION
        # -----------------------------------------------
        try:
            parsed_agents = (
                json.loads(selected_agents)
                if selected_agents
                else None
            )
        except json.JSONDecodeError as exc:
            raise HTTPException(
                status_code=400,
                detail="Invalid selected_agents JSON format.",
            ) from exc

        if (
            parsed_agents is not None
            and not isinstance(parsed_agents, list)
        ):
            raise HTTPException(
                status_code=400,
                detail="selected_agents must be a JSON list.",
            )

        try:
            plan_result = get_execution_plan(
                execution_mode=execution_mode,
                selected_agents=parsed_agents,
            )
        except ValueError as exc:
            raise HTTPException(
                status_code=400,
                detail=str(exc),
            ) from exc

        # Use normalized execution settings from the validated plan.
        execution_mode = plan_result["execution_mode"]
        parsed_agents = plan_result["selected_agents"]

        # -----------------------------------------------
        # CREATE ONE INSPECTION RECORD
        # -----------------------------------------------

        inspection = InspectionRecord(
            user_id=current_user.id,
            project_id=project_id,
            inspection_name=inspection_name,
            location=location,
            notes=notes,
            original_image="",
            annotated_image="",
            detections=[],
            risk_score=0,
            risk_level="Processing",
            recommendations=[],
            safety_assessment={},
        )

        db.add(inspection)
        db.flush()

        # -----------------------------------------------
        # SAVE ALL ORIGINAL IMAGES
        # -----------------------------------------------

        storage_dir = get_inspection_storage(project_id)

        saved_images: list[dict] = []
        image_paths: list[str] = []

        for index, (original_filename, extension, content) in enumerate(
            uploaded_contents
        ):
            # Unique names prevent one image from overwriting another.
            image_filename = (
                f"original_{inspection.id}_{index + 1}{extension}"
            )

            image_path = storage_dir / image_filename
            image_path.write_bytes(content)
            created_paths.append(image_path)

            relative_path = str(
                image_path.relative_to(BASE_DIR)
            )

            image_paths.append(str(image_path))

            saved_images.append({
                "index": index,
                "filename": original_filename,
                "stored_filename": image_filename,
                "original_image": relative_path,
                "annotated_image": None,
                "ppe_annotated_image": None,
                "total_detections": 0,
            })

        # First image remains the legacy primary image.
        inspection.original_image = saved_images[0]["original_image"]

        # -----------------------------------------------
        # PROJECT METADATA
        # -----------------------------------------------

        project_metadata = {}

        if project:
            project_metadata = {
                "project_id": project.id,
                "project_name": project.name,
                "project_code": project.project_code,
                "project_type": project.type,
                "site_address": project.site_address,
                "city": project.city,
                "state": project.state,
                "manager": project.manager,
                "workers": project.workers,
            }

        # -----------------------------------------------
        # LOAD COMPLIANCE REQUIREMENTS
        # -----------------------------------------------

        compliance_records = (
            db.query(ComplianceRequirement)
            .order_by(ComplianceRequirement.id.asc())
            .all()
        )

        compliance_requirements = [
            {
                "id": item.id,
                "requirement": item.requirement,
                "category": item.category,
                "description": item.description or "",
                "status": item.status,
                "priority": item.priority,
                "due_date": item.due_date,
            }
            for item in compliance_records
        ]
        print("\n========== INSPECTION ROUTE DEBUG ==========")
        print("Database records:", len(compliance_records))
        print("Requirements prepared:", len(compliance_requirements))
        print("Requirements:", compliance_requirements)
        print("============================================\n")

        # -----------------------------------------------
        # EXECUTE LANGGRAPH ONCE FOR ALL IMAGES
        # -----------------------------------------------
        print("\n========== BEFORE GRAPH CALL ==========")
        print("Requirements being passed:", len(compliance_requirements))
        print("=======================================\n")
        graph_result = run_safety_graph(
            # Retained for existing single-image compatibility.
            image_path=image_paths[0],

            # New multi-image input.
            image_paths=image_paths,

            storage_dir=str(storage_dir),
            site_id=str(project_id or ""),
            inspection_id=str(inspection.id),

            project_id=project_id,
            project_name=project.name if project else None,
            project_code=project.project_code if project else None,

            location=location,
            original_image=saved_images[0]["stored_filename"],

            site_metadata=project_metadata,

            inspection_data={
                "inspection_id": inspection.id,
                "inspection_name": inspection_name,
                "project_id": project_id,
                "location": location,
                "notes": notes,
                "image_count": len(saved_images),
            },

            compliance_requirements=compliance_requirements,

            execution_mode=execution_mode,
            selected_agents=parsed_agents,
        )

        # -----------------------------------------------
        # EXTRACT CONSOLIDATED RESULTS
        # -----------------------------------------------
        detection_result = graph_result.get("detection_result") or {}
        safety_assessment = graph_result.get("safety_assessment") or {}
        hazard_analysis = graph_result.get("hazard_analysis") or {}
        risk_assessment = graph_result.get("risk_assessment") or {}
        site_risk_result = graph_result.get("site_risk_result") or {}
        compliance_assessment = graph_result.get("compliance_assessment") or {}
        if not isinstance(compliance_assessment, dict):
            raise RuntimeError(
                "Compliance Agent returned an invalid assessment."
            )
        insurance_assessment = graph_result.get("insurance_assessment") or {}
        alert_result = graph_result.get("alert_result") or {}
        inspection_report = graph_result.get("inspection_report") or {}
        alert_result = consolidate_ppe_alerts(alert_result)

        if not isinstance(detection_result, dict):
            raise RuntimeError("Detection Agent returned an invalid result.")

        if not isinstance(inspection_report, dict):
            raise RuntimeError("Reporting Agent returned an invalid report.")

        detections = (
            graph_result.get("detections")
            or detection_result.get("detections", [])
        )

        if not isinstance(detections, list):
            raise RuntimeError("Detection results must be a list.")

        # -----------------------------------------------
        # VALIDATE EACH GENERATED ANNOTATION
        # -----------------------------------------------

        detection_images = detection_result.get("images", [])

        if (
            not isinstance(detection_images, list)
            or len(detection_images) != len(saved_images)
        ):
            raise RuntimeError(
                "Detection Agent did not return results for every uploaded image."
            )

        for index, (saved, detected) in enumerate(
            zip(saved_images, detection_images)
        ):
            if not isinstance(detected, dict):
                raise RuntimeError(
                    f"Invalid detection metadata for image {index + 1}."
                )

            annotated_filename = detected.get("annotated_image")
            ppe_filename = detected.get("ppe_annotated_image")

            if not annotated_filename:
                raise RuntimeError(
                    f"Annotated image was not returned for image {index + 1}."
                )

            # Use only a filename, never a path supplied by the detector.
            annotated_name = Path(
                str(annotated_filename)
            ).name

            annotated_path = storage_dir / annotated_name

            if not annotated_path.is_file():
                raise RuntimeError(
                    f"Annotated image file was not found for image {index + 1}."
                )

            created_paths.append(annotated_path)

            saved["annotated_image"] = str(
                annotated_path.relative_to(BASE_DIR)
            )

            saved["total_detections"] = detected.get(
                "total_detections", 0
            )

            if ppe_filename:
                ppe_name = Path(str(ppe_filename)).name
                ppe_path = storage_dir / ppe_name

                if not ppe_path.is_file():
                    raise RuntimeError(
                        f"PPE annotation file was not found for image {index + 1}."
                    )

                created_paths.append(ppe_path)

                saved["ppe_annotated_image"] = str(
                    ppe_path.relative_to(BASE_DIR)
                )

        # First annotation remains the legacy primary annotation.
        inspection.annotated_image = saved_images[0]["annotated_image"]

        # -----------------------------------------------
        # PERSIST COMPLIANCE FINDINGS
        # -----------------------------------------------

        if compliance_assessment:
            evaluated = compliance_assessment.get(
                "evaluated_requirements", []
            )

            if not isinstance(evaluated, list):
                raise RuntimeError(
                    "Invalid compliance assessment results."
                )

            valid_requirement_ids = {
                item.id for item in compliance_records
            }

            for item in evaluated:
                requirement_id = item.get("requirement_id")

                if requirement_id not in valid_requirement_ids:
                    raise RuntimeError(
                        "Compliance assessment references an unknown requirement."
                    )

                existing = (
                    db.query(ComplianceAssessment)
                    .filter(
                        ComplianceAssessment.inspection_id == inspection.id,
                        ComplianceAssessment.requirement_id == requirement_id,
                    )
                    .first()
                )

                record = existing or ComplianceAssessment(
                    user_id=current_user.id,
                    project_id=project_id,
                    inspection_id=inspection.id,
                    requirement_id=requirement_id,
                )

                record.assessment = item.get(
                    "assessment", "Insufficient Evidence"
                )
                record.suggested_status = item.get(
                    "suggested_status", "Needs Review"
                )
                record.priority = item.get("priority")
                record.matched_categories = item.get(
                    "matched_categories", []
                )
                record.evidence = item.get("evidence", [])
                record.explanation = item.get("explanation")

                if existing is None:
                    db.add(record)

        # -----------------------------------------------
        # CREATE INCIDENTS FROM HIGH / CRITICAL ALERTS
        # -----------------------------------------------

        incident_ids = []

        alerts = (
            alert_result.get("alerts", [])
            if alert_result
            else []
        )

        if not isinstance(alerts, list):
            raise RuntimeError("Invalid alert results.")

        seen_incident_keys = set()

        for alert in alerts:
            if (
                not isinstance(alert, dict)
                or alert.get("priority") not in {"Critical", "High"}
            ):
                continue

            title = str(
                alert.get("title") or "Safety Hazard"
            )[:255]

            category = str(
                alert.get("hazard") or "Overall Site Risk"
            )[:100]

            incident_key = (title, category)

            if incident_key in seen_incident_keys:
                continue

            seen_incident_keys.add(incident_key)

            existing = (
                db.query(ComplianceAssessment)
                .filter(
                    ComplianceAssessment.user_id == current_user.id,
                    ComplianceAssessment.inspection_id == inspection.id,
                    ComplianceAssessment.requirement_id == requirement_id,
                )
                .first()
            )

            if existing:
                incident_ids.append(existing.id)
                continue

            incident = Incident(
                user_id=current_user.id,
                project_id=project_id,
                inspection_id=inspection.id,
                title=title,
                site=(
                    location
                    or (project.site_address if project else None)
                    or "Unspecified site"
                )[:255],
                category=category,
                severity=alert["priority"],
                reported_by="ConstructSafe AI",
                description=str(
                    alert.get("description") or ""
                )[:10000],
            )

            db.add(incident)
            db.flush()

            incident_ids.append(incident.id)

        # -----------------------------------------------
        # SAVE ONE CONSOLIDATED REPORT
        # -----------------------------------------------

        if inspection_report:
            reports_dir = (
                PROJECT_STORAGE_DIR / str(project_id) / "reports"
                if project_id is not None
                else UPLOAD_DIR / "reports"
            )

            reports_dir.mkdir(parents=True, exist_ok=True)

            report_path = (
                reports_dir / f"inspection_{inspection.id}.json"
            )

            report_path.write_text(
                json.dumps(
                    inspection_report,
                    indent=2,
                    ensure_ascii=False,
                    default=str,
                ),
                encoding="utf-8",
            )

            created_paths.append(report_path)

        # -----------------------------------------------
        # PERSIST ALL RESULTS IN EXISTING JSON COLUMN
        # -----------------------------------------------

        persisted_assessment = {
            **safety_assessment,

            "workflow_results": {
                "detection_agent": detection_result,
                "hazard_analysis": hazard_analysis,
                "risk_assessment": risk_assessment,
                "site_risk_agent": site_risk_result,
                "compliance_agent": compliance_assessment,
                "insurance_agent": insurance_assessment,
                "alert_generation_agent": alert_result,
                "inspection_report": inspection_report,

                # All image paths are stored under this inspection.
                "image_records": saved_images,
                "image_count": len(saved_images),

                "incident_ids": incident_ids,

                "execution_mode": graph_result.get("execution_mode"),
                "selected_agents": graph_result.get(
                    "selected_agents", []
                ),
                "supporting_agents": graph_result.get(
                    "supporting_agents", []
                ),
                "executed_agents": graph_result.get(
                    "executed_agents", []
                ),
                "execution_plan": graph_result.get(
                    "execution_plan", []
                ),
            },
        }

        # -----------------------------------------------
        # UPDATE THE SINGLE INSPECTION RECORD
        # -----------------------------------------------

        inspection.detections = detections

        inspection.risk_score = int(
            round(risk_assessment.get("risk_score", 0) or 0)
        )

        inspection.risk_level = risk_assessment.get(
            "risk_level", "Needs Review"
        )

        inspection.recommendations = site_risk_result.get(
            "recommendations",
            safety_assessment.get("recommendations", []),
        )

        inspection.safety_assessment = persisted_assessment

        db.commit()
        db.refresh(inspection)

        # -----------------------------------------------
        # BUILD BACKWARD-COMPATIBLE RESPONSE
        # -----------------------------------------------

        image_urls = build_image_urls(
            inspection.id,
            saved_images,
        )

        first_image = image_urls[0]

        return {
            "execution_mode": graph_result.get("execution_mode"),
            "selected_agents": graph_result.get("selected_agents", []),
            "supporting_agents": graph_result.get("supporting_agents", []),
            "executed_agents": graph_result.get("executed_agents", []),
            "execution_plan": graph_result.get("execution_plan", []),

            "message": (
                "Safety inspection and agent workflow completed successfully."
            ),

            "inspection_id": inspection.id,
            "inspection_name": inspection.inspection_name,
            "project_id": inspection.project_id,
            "project_name": project.name if project else None,
            "project_code": project.project_code if project else None,
            "location": inspection.location,
            "notes": inspection.notes,
            "status": inspection.status,

            # Existing URL fields retained for old frontend consumers.
            "original_image_url": (
                f"/api/inspections/{inspection.id}/image/original"
            ),
            "annotated_image_url": (
                f"/api/inspections/{inspection.id}/image/annotated"
            ),
            "ppe_annotated_image_url": (
                f"/api/inspections/{inspection.id}/image/ppe"
                if first_image["ppe_annotated_image_url"]
                else None
            ),

            # New multi-image response.
            "image_count": len(saved_images),
            "images": image_urls,

            "report_url": (
                f"/api/inspections/{inspection.id}/report"
                if report_path
                else None
            ),

            "incident_ids": incident_ids,

            "detection_summary": {
                "total_detections": len(detections),
                "detections": detections,
            },

            "detection_agent": detection_result,
            "safety_agent": safety_assessment,
            "hazard_analysis": hazard_analysis,
            "risk_assessment": risk_assessment,
            "site_risk_agent": site_risk_result,
            "compliance_agent": compliance_assessment,
            "insurance_agent": insurance_assessment,
            "alert_generation_agent": alert_result,
            "inspection_report": inspection_report,

            "workflow_results": persisted_assessment["workflow_results"],
        }

    except HTTPException:
        db.rollback()

        for path in set(created_paths):
            try:
                path.unlink(missing_ok=True)
            except OSError:
                logger.exception(
                    "Failed to clean up inspection file: %s", path
                )

        raise

    except Exception as exc:
        logger.exception("Inspection execution failed.")

        db.rollback()

        for path in set(created_paths):
            try:
                path.unlink(missing_ok=True)
            except OSError:
                logger.exception(
                    "Failed to clean up inspection file: %s", path
                )

        raise HTTPException(
            status_code=500,
            detail=f"Inspection execution failed: {str(exc)}",
        ) from exc

    finally:
        for uploaded_file in files or []:
            try:
                await uploaded_file.close()
            except Exception:
                logger.exception("Failed to close uploaded image.")


# --------------------------------------------------
# UPDATE INSPECTION STATUS
# --------------------------------------------------

@router.patch("/{inspection_id}/status")
def update_inspection_status(
    inspection_id: int,
    status: str = Body(..., embed=True),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    allowed_statuses = {"Open", "In Progress", "Resolved"}

    if status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid status. Choose Open, In Progress, or Resolved.",
        )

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

    inspection.status = status

    db.commit()
    db.refresh(inspection)

    return {
        "message": "Inspection status updated successfully.",
        "inspection_id": inspection.id,
        "status": inspection.status,
    }


# --------------------------------------------------
# DELETE INSPECTION
# --------------------------------------------------

@router.delete("/{inspection_id}", status_code=204)
def delete_inspection(
    inspection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete one inspection, dependent rows, and all its image files."""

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

    file_paths: list[Path] = []

    # Collect every image belonging to this inspection.
    for record in get_image_records(inspection):
        for key in (
            "original_image",
            "annotated_image",
            "ppe_annotated_image",
        ):
            path = safe_backend_path(record.get(key))

            if path:
                file_paths.append(path)

    # Also retain support for older inspection paths.
    for relative_path in (
        inspection.original_image,
        inspection.annotated_image,
    ):
        path = safe_backend_path(relative_path)

        if path:
            file_paths.append(path)

    report_path = get_report_path(inspection)

    reports_dir = report_path.parent.resolve()

    if report_path.is_relative_to(reports_dir):
        file_paths.append(report_path)

    # Delete compliance assessment rows.
    db.query(ComplianceAssessment).filter(
        ComplianceAssessment.inspection_id == inspection.id
    ).delete(synchronize_session=False)

    # Keep incident records, but unlink the deleted inspection.
    db.query(Incident).filter(
        Incident.inspection_id == inspection.id
    ).update(
        {"inspection_id": None},
        synchronize_session=False,
    )

    db.delete(inspection)
    db.commit()

    # Remove files after the database transaction succeeds.
    for path in set(file_paths):
        try:
            path.unlink(missing_ok=True)
        except OSError:
            logger.exception(
                "Failed to delete inspection file: %s", path
            )

    return Response(status_code=204)


# --------------------------------------------------
# INSPECTION HISTORY
# --------------------------------------------------

@router.get("/")
def get_inspection_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    records = (
        db.query(InspectionRecord, Project)
        .outerjoin(
            Project,
            InspectionRecord.project_id == Project.id,
        )
        .filter(InspectionRecord.user_id == current_user.id)
        .order_by(InspectionRecord.created_at.desc())
        .all()
    )

    inspections = []

    for inspection, project in records:
        workflow = get_workflow_results(inspection)
        image_records = get_image_records(inspection)
        image_urls = build_image_urls(
            inspection.id,
            image_records,
        )

        first_image = image_urls[0] if image_urls else {}

        inspections.append({
            "id": inspection.id,

            "original_image": inspection.original_image,
            "annotated_image": inspection.annotated_image,

            # Existing URL fields retained.
            "original_image_url": (
                f"/api/inspections/{inspection.id}/image/original"
            ),
            "annotated_image_url": (
                f"/api/inspections/{inspection.id}/image/annotated"
            ),
            "ppe_annotated_image_url": (
                f"/api/inspections/{inspection.id}/image/ppe"
                if first_image.get("ppe_annotated_image_url")
                else None
            ),

            # New multi-image fields.
            "image_count": len(image_records),
            "images": image_urls,

            "report_url": (
                f"/api/inspections/{inspection.id}/report"
                if workflow.get("inspection_report")
                else None
            ),

            "risk_score": inspection.risk_score,
            "risk_level": inspection.risk_level,
            "status": inspection.status,
            "detections": inspection.detections,
            "recommendations": inspection.recommendations,
            "safety_assessment": inspection.safety_assessment,
            "workflow_results": workflow,

            "project_id": inspection.project_id,
            "inspection_name": inspection.inspection_name,
            "location": inspection.location,
            "notes": inspection.notes,

            "project_name": project.name if project else None,
            "project_code": project.project_code if project else None,
            "project_address": (
                project.site_address if project else None
            ),
            "project_city": project.city if project else None,
            "project_state": project.state if project else None,
            "project_pin_code": (
                project.pin_code if project else None
            ),

            "created_at": (
                inspection.created_at.isoformat()
                if inspection.created_at
                else None
            ),
        })

    return {
        "total": len(inspections),
        "inspections": inspections,
    }


# --------------------------------------------------
# GET ONE INSPECTION
# --------------------------------------------------

@router.get("/{inspection_id}")
def get_inspection(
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

    workflow = get_workflow_results(inspection)
    image_records = get_image_records(inspection)
    image_urls = build_image_urls(
        inspection.id,
        image_records,
    )

    first_image = image_urls[0] if image_urls else {}

    return {
        "id": inspection.id,

        "original_image": inspection.original_image,
        "annotated_image": inspection.annotated_image,

        # Existing fields retained.
        "original_image_url": (
            f"/api/inspections/{inspection.id}/image/original"
        ),
        "annotated_image_url": (
            f"/api/inspections/{inspection.id}/image/annotated"
        ),
        "ppe_annotated_image_url": (
            f"/api/inspections/{inspection.id}/image/ppe"
            if first_image.get("ppe_annotated_image_url")
            else None
        ),

        # New multi-image fields.
        "image_count": len(image_records),
        "images": image_urls,

        "report_url": (
            f"/api/inspections/{inspection.id}/report"
            if workflow.get("inspection_report")
            else None
        ),

        "detections": inspection.detections,
        "risk_score": inspection.risk_score,
        "risk_level": inspection.risk_level,
        "status": inspection.status,
        "recommendations": inspection.recommendations,
        "safety_assessment": inspection.safety_assessment,
        "workflow_results": workflow,

        "project_id": inspection.project_id,
        "inspection_name": inspection.inspection_name,
        "location": inspection.location,
        "notes": inspection.notes,

        "created_at": (
            inspection.created_at.isoformat()
            if inspection.created_at
            else None
        ),
    }


# --------------------------------------------------
# GET ONE IMAGE (BACKWARD COMPATIBILITY)
# --------------------------------------------------

@router.get("/{inspection_id}/image/{image_type}")
def get_inspection_image(
    inspection_id: int,
    image_type: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return the first image using the existing URL structure."""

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

    image_path = get_inspection_image_path(
        inspection,
        image_index=0,
        image_type=image_type,
    )

    if image_path is None or not image_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Inspection image file not found.",
        )

    return FileResponse(image_path)


# --------------------------------------------------
# GET ANY IMAGE IN A MULTI-IMAGE INSPECTION
# --------------------------------------------------

@router.get("/{inspection_id}/images/{image_index}/{image_type}")
def get_inspection_image_by_index(
    inspection_id: int,
    image_index: int,
    image_type: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return an individual original, annotated, or PPE image."""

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

    image_path = get_inspection_image_path(
        inspection,
        image_index=image_index,
        image_type=image_type,
    )

    if image_path is None or not image_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Inspection image file not found.",
        )

    return FileResponse(image_path)


# --------------------------------------------------
# GET CONSOLIDATED REPORT
# --------------------------------------------------

@router.get("/{inspection_id}/report")
def get_inspection_report(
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

    report = get_workflow_results(
        inspection
    ).get("inspection_report")

    if not report:
        raise HTTPException(
            status_code=404,
            detail="Report not available.",
        )

    report_path = get_report_path(inspection)

    if (
        not report_path.is_relative_to(report_path.parent)
        or not report_path.is_file()
    ):
        raise HTTPException(
            status_code=404,
            detail="Report file not found.",
        )

    return FileResponse(
        report_path,
        media_type="application/json",
        filename=report_path.name,
    )
