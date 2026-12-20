from pathlib import Path
from datetime import datetime
from typing import Any
import json
import logging
import uuid
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Body,
    Query,
    File,
    Form,
    UploadFile,
)
from fastapi.responses import FileResponse
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.routes.auth import get_current_user
from models.agent_studio import (
    AgentExecution,
    AgentExecutionStep,
)
from app.models import Project, User
from app.agents.graph import run_safety_graph
from app.agents.routing_agents import get_execution_plan
from models.compliance import ComplianceRequirement

router = APIRouter(
    prefix="/agent-studio",
    tags=["AI Agent Studio"],
)

# ==================================================
# AGENT STUDIO STORAGE CONFIGURATION
# ==================================================
BASE_DIR = Path(__file__).resolve().parents[2]
AGENT_STUDIO_STORAGE_DIR = BASE_DIR / "agent_studio"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_IMAGES = 10
logger = logging.getLogger(__name__)

def get_execution_storage(user_id: int, execution_id: int) -> Path:
    """Each execution gets its own private storage directory."""
    storage_dir = (
        AGENT_STUDIO_STORAGE_DIR
        / str(user_id)
        / str(execution_id)
    )
    storage_dir.mkdir(parents=True, exist_ok=True)
    return storage_dir


def safe_execution_path(relative_path: str | None) -> Path | None:
    """Resolve stored paths safely inside the backend directory."""
    if not relative_path:
        return None

    candidate = (BASE_DIR / relative_path).resolve()
    if not candidate.is_relative_to(BASE_DIR.resolve()):
        return None

    return candidate

def resolve_generated_image(
    storage_dir: Path,
    image_value: str | None,
) -> Path | None:
    """
    Resolve an image path returned by Detection Agent.
    Only allow files inside this execution's storage directory.
    """
    if not image_value:
        return None

    storage_root = storage_dir.resolve()
    supplied_path = Path(str(image_value))

    if supplied_path.is_absolute():
        candidate = supplied_path.resolve()
    else:
        candidate = (storage_root / supplied_path).resolve()

    if not candidate.is_relative_to(storage_root):
        return None

    if not candidate.is_file():
        return None

    return candidate

def build_execution_image_urls(
    execution_id: int,
    original_images: list,
    annotated_images: list,
    ppe_images: list,
) -> list[dict]:
    """Build image URLs for the results page."""
    results = []
    for index, original in enumerate(original_images):
        results.append({
            "index": index,
            "filename": original.get("filename"),
            "original_image_url": (
                f"/api/agent-studio/executions/"
                f"{execution_id}/images/{index}/original"
            ),
            "annotated_image_url": (
                f"/api/agent-studio/executions/"
                f"{execution_id}/images/{index}/annotated"
                if index < len(annotated_images)
                and annotated_images[index].get("path")
                else None
            ),
            "ppe_annotated_image_url": (
                f"/api/agent-studio/executions/"
                f"{execution_id}/images/{index}/ppe"
                if index < len(ppe_images)
                and ppe_images[index].get("path")
                else None
            ),
        })
    return results

# ==================================================
# HELPERS
# ==================================================
def get_user_execution(
    execution_id: int,
    current_user: User,
    db: Session,
) -> AgentExecution:
    execution = (
        db.query(AgentExecution)
        .filter(
            AgentExecution.id == execution_id,
            AgentExecution.user_id == current_user.id,
        )
        .first()
    )

    if not execution:
        raise HTTPException(
            status_code=404,
            detail="Agent execution not found.",
        )

    return execution

def execution_to_dict(execution: AgentExecution) -> dict[str, Any]:
    return {
        "id": execution.id,
        "execution_name": execution.execution_name,
        "user_id": execution.user_id,
        "project_id": execution.project_id,
        "location": execution.location,
        "notes": execution.notes,
        "execution_mode": execution.execution_mode,
        "selected_agents": execution.selected_agents or [],
        "execution_plan": execution.execution_plan or [],
        "supporting_agents": execution.supporting_agents or [],
        "status": execution.status,
        "error_message": execution.error_message,
        "image_count": execution.image_count,
        "original_images": execution.original_images or [],
        "annotated_images": execution.annotated_images or [],
        "ppe_images": execution.ppe_images or [],
        "workflow_results": execution.workflow_results,
        "inspection_report": execution.inspection_report,
        "report_url": execution.report_url,
        "started_at": (
            execution.started_at.isoformat()
            if execution.started_at else None
        ),
        "completed_at": (
            execution.completed_at.isoformat()
            if execution.completed_at else None
        ),
        "created_at": execution.created_at.isoformat(),
        "updated_at": execution.updated_at.isoformat(),
        "steps": [
            {
                "id": step.id,
                "agent_name": step.agent_name,
                "display_name": step.display_name,
                "sequence": step.sequence,
                "status": step.status,
                "input_data": step.input_data,
                "output_data": step.output_data,
                "error_message": step.error_message,
                "started_at": (
                    step.started_at.isoformat()
                    if step.started_at else None
                ),
                "completed_at": (
                    step.completed_at.isoformat()
                    if step.completed_at else None
                ),
            }
            for step in execution.steps
        ],
    }

# ==================================================
# CREATE EXECUTION
# ==================================================
@router.post("/executions")
def create_execution(
    payload: dict = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    project_id = payload.get("project_id")
    # Verify project ownership.
    if project_id is not None:
        project = (
            db.query(Project)
            .filter(
                Project.id == project_id,
                Project.user_id == current_user.id,
            )
            .first()
        )

        if not project:
            raise HTTPException(
                status_code=404,
                detail="Project not found.",
            )

    selected_agents = payload.get("selected_agents", [])
    execution_plan = payload.get("execution_plan", [])

    if not isinstance(selected_agents, list):
        raise HTTPException(
            status_code=400,
            detail="selected_agents must be a list.",
        )

    if not isinstance(execution_plan, list):
        raise HTTPException(
            status_code=400,
            detail="execution_plan must be a list.",
        )

    execution = AgentExecution(
        user_id=current_user.id,
        project_id=project_id,
        execution_name=payload.get("execution_name"),
        location=payload.get("location"),
        notes=payload.get("notes"),
        execution_mode=payload.get("execution_mode", "all"),
        selected_agents=selected_agents,
        execution_plan=execution_plan,
        supporting_agents=payload.get("supporting_agents", []),
        status="Running",
        image_count=payload.get("image_count", 0),
        original_images=payload.get("original_images", []),
        annotated_images=[],
        ppe_images=[],
        started_at=datetime.utcnow(),
    )

    db.add(execution)
    db.commit()
    db.refresh(execution)

    return {
        "message": "Agent execution created successfully.",
        "execution_id": execution.id,
        "status": execution.status,
    }

# ==================================================
# UPLOAD IMAGES AND EXECUTE AI AGENTS
# ==================================================
@router.post("/execute")
async def execute_agent_inspection(
    files: list[UploadFile] = File(...),
    execution_name: str | None = Form(None),
    project_id: int | None = Form(None),
    location: str | None = Form(None),
    notes: str | None = Form(None),
    execution_mode: str = Form("all"),
    selected_agents: str | None = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Execute one AI Agent inspection for multiple images.

    Unlike regular inspections, this endpoint:
    - Does not create InspectionRecord.
    - Does not write to regular Inspection History.
    - Stores results in AgentExecution.
    - Runs LangGraph only once for all uploaded images.
    """

    execution = None
    created_paths: list[Path] = []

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
        # VALIDATE UPLOADED IMAGES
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

        uploaded_contents = []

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
                    detail="Upload JPG, JPEG, PNG, or WEBP images only.",
                )

            content = await uploaded_file.read(
                MAX_FILE_SIZE + 1
            )

            if not content:
                raise HTTPException(
                    status_code=400,
                    detail=f"Image {index + 1} is empty.",
                )

            if len(content) > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=413,
                    detail=f"Image {index + 1} exceeds 10 MB.",
                )

            uploaded_contents.append({
                "filename": uploaded_file.filename,
                "extension": extension,
                "content": content,
            })

        # -----------------------------------------------
        # VALIDATE AGENT SELECTION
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

        execution_mode = plan_result["execution_mode"]
        parsed_agents = plan_result["selected_agents"]
        execution_plan = plan_result["execution_plan"]
        supporting_agents = plan_result.get(
            "supporting_agents", []
        )

        # -----------------------------------------------
        # CREATE EXECUTION RECORD
        # -----------------------------------------------

        execution = AgentExecution(
            user_id=current_user.id,
            project_id=project_id,
            execution_name=execution_name,
            location=location,
            notes=notes,
            execution_mode=execution_mode,
            selected_agents=parsed_agents,
            execution_plan=execution_plan,
            supporting_agents=supporting_agents,
            status="Running",
            image_count=len(uploaded_contents),
            original_images=[],
            annotated_images=[],
            ppe_images=[],
            workflow_results={},
            inspection_report=None,
            started_at=datetime.utcnow(),
        )

        db.add(execution)
        db.commit()
        db.refresh(execution)

        # -----------------------------------------------
        # CREATE EXECUTION-SPECIFIC STORAGE
        # -----------------------------------------------

        storage_dir = get_execution_storage(
            current_user.id,
            execution.id,
        )

        saved_images = []
        image_paths = []

        for index, uploaded in enumerate(uploaded_contents):

            image_filename = (
                f"original_{execution.id}_{index + 1}"
                f"{uploaded['extension']}"
            )

            image_path = storage_dir / image_filename

            image_path.write_bytes(uploaded["content"])
            created_paths.append(image_path)

            relative_path = str(
                image_path.relative_to(BASE_DIR)
            )

            image_paths.append(str(image_path))

            saved_images.append({
                "index": index,
                "filename": uploaded["filename"],
                "stored_filename": image_filename,
                "path": relative_path,
            })

        # Save original image metadata immediately.
        execution.original_images = saved_images
        db.commit()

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

        # -----------------------------------------------
        # RUN EXISTING LANGGRAPH WORKFLOW ONCE
        # -----------------------------------------------

        graph_result = run_safety_graph(
            image_path=image_paths[0],
            image_paths=image_paths,

            storage_dir=str(storage_dir),

            site_id=str(project_id or ""),
            inspection_id=str(execution.id),

            project_id=project_id,
            project_name=project.name if project else None,
            project_code=project.project_code if project else None,

            location=location,

            original_image=saved_images[0]["stored_filename"],

            site_metadata=project_metadata,

            inspection_data={
                "inspection_id": execution.id,
                "inspection_name": execution_name,
                "project_id": project_id,
                "location": location,
                "notes": notes,
                "image_count": len(saved_images),
            },

            compliance_requirements=compliance_requirements,

            execution_mode=execution_mode,
            selected_agents=parsed_agents,
        )

        if not isinstance(graph_result, dict):
            raise RuntimeError(
                "LangGraph returned an invalid execution result."
            )

        # -----------------------------------------------
        # EXTRACT WORKFLOW RESULTS
        # -----------------------------------------------

        detection_result = (
            graph_result.get("detection_result") or {}
        )

        safety_assessment = (
            graph_result.get("safety_assessment") or {}
        )

        hazard_analysis = (
            graph_result.get("hazard_analysis") or {}
        )

        risk_assessment = (
            graph_result.get("risk_assessment") or {}
        )

        site_risk_result = (
            graph_result.get("site_risk_result") or {}
        )

        compliance_assessment = (
            graph_result.get("compliance_assessment") or {}
        )

        insurance_assessment = (
            graph_result.get("insurance_assessment") or {}
        )

        alert_result = (
            graph_result.get("alert_result") or {}
        )

        inspection_report = (
            graph_result.get("inspection_report") or {}
        )

        if not isinstance(detection_result, dict):
            raise RuntimeError(
                "Detection Agent returned invalid results."
            )

        if not isinstance(inspection_report, dict):
            raise RuntimeError(
                "Reporting Agent returned an invalid report."
            )

        detections = (
            graph_result.get("detections")
            or detection_result.get("detections", [])
        )

        if not isinstance(detections, list):
            raise RuntimeError(
                "Detection results must be a list."
            )

        # -----------------------------------------------
        # VALIDATE GENERATED ANNOTATED IMAGES
        # -----------------------------------------------
        detection_images = detection_result.get("images", [])
        if (
            not isinstance(detection_images, list)
            or len(detection_images) != len(saved_images)
        ):
            raise RuntimeError(
                "Detection Agent did not return results for every image."
            )

        annotated_images = []
        ppe_images = []
        for index, detected in enumerate(detection_images):
            if not isinstance(detected, dict):
                raise RuntimeError(
                    f"Invalid detection metadata for image {index + 1}."
                )
            # Detection node returns these paths in each image record.
            annotated_value = detected.get("annotated_image")
            ppe_value = detected.get("ppe_annotated_image")
            annotated_path = resolve_generated_image(
                storage_dir,
                annotated_value,
            )
            if annotated_path is None:
                raise RuntimeError(
                    f"Annotated image missing or invalid for image {index + 1}."
                )
            annotated_images.append({
                "index": index,
                "filename": annotated_path.name,
                "path": str(annotated_path.relative_to(BASE_DIR)),
                "total_detections": detected.get(
                    "total_detections", 0
                ),
            })
            ppe_path = resolve_generated_image(
                storage_dir,
                ppe_value,
            )
            ppe_images.append({
                "index": index,
                "filename": ppe_path.name if ppe_path else None,
                "path": (
                    str(ppe_path.relative_to(BASE_DIR))
                    if ppe_path else None
                ),
            })

        # -----------------------------------------------
        # BUILD CONSOLIDATED WORKFLOW RESULTS
        # -----------------------------------------------

        workflow_results = {
            "detection_agent": detection_result,
            "hazard_analysis": hazard_analysis,
            "risk_assessment": risk_assessment,
            "site_risk_agent": site_risk_result,
            "compliance_agent": compliance_assessment,
            "insurance_agent": insurance_assessment,
            "alert_generation_agent": alert_result,
            "inspection_report": inspection_report,
            "image_results": graph_result.get("image_results", []),
            "images": graph_result.get("images", []),

            "image_records": [
                {
                    "index": index,
                    "filename": saved_images[index]["filename"],
                    "original_image": saved_images[index]["path"],
                    "annotated_image": annotated_images[index]["path"],
                    "ppe_annotated_image": (
                        ppe_images[index]["path"]
                        if ppe_images[index]["path"]
                        else None
                    ),
                    "total_detections": (
                        annotated_images[index]["total_detections"]
                    ),
                }
                for index in range(len(saved_images))
            ],

            "image_count": len(saved_images),

            "execution_mode": graph_result.get("execution_mode"),
            "selected_agents": graph_result.get(
                "selected_agents", parsed_agents
            ),
            "supporting_agents": graph_result.get(
                "supporting_agents", supporting_agents
            ),
            "executed_agents": graph_result.get(
                "executed_agents", []
            ),
            "execution_plan": graph_result.get(
                "execution_plan", execution_plan
            ),
        }

        # -----------------------------------------------
        # SAVE CONSOLIDATED JSON REPORT
        # -----------------------------------------------

        report_path = storage_dir / (
            f"agent_execution_{execution.id}_report.json"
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
        # SAVE EXECUTION RESULTS
        # -----------------------------------------------

        execution.original_images = saved_images
        execution.annotated_images = annotated_images
        execution.ppe_images = ppe_images

        execution.workflow_results = workflow_results
        execution.inspection_report = inspection_report

        execution.execution_mode = graph_result.get(
            "execution_mode", execution_mode
        )

        execution.selected_agents = graph_result.get(
            "selected_agents", parsed_agents
        )

        execution.execution_plan = graph_result.get(
            "execution_plan", execution_plan
        )

        execution.supporting_agents = graph_result.get(
            "supporting_agents", supporting_agents
        )

        # execution.report_file_path = str(report_path)
        execution.report_url = (
            f"/api/agent-studio/executions/{execution.id}/report"
        )

        execution.status = "Completed"
        execution.error_message = None
        execution.completed_at = datetime.utcnow()

        db.commit()
        db.refresh(execution)

        # -----------------------------------------------
        # RETURN RESULTS TO FRONTEND
        # -----------------------------------------------
        image_urls = build_execution_image_urls(
            execution.id,
            saved_images,
            annotated_images,
            ppe_images,
        )

        inspection_overview = inspection_report.get(
            "inspection_overview"
        )
        if isinstance(inspection_overview, dict) and image_urls:
            first_image = image_urls[0]
            inspection_overview["original_image"] = (
                first_image["original_image_url"]
            )
            inspection_overview["annotated_image"] = (
                first_image["annotated_image_url"]
            )
            inspection_overview["ppe_image"] = (
                first_image["ppe_annotated_image_url"]
            )
            inspection_overview["image_status"] = {
                "original_image_available": bool(
                    first_image["original_image_url"]
                ),
                "annotated_image_available": bool(
                    first_image["annotated_image_url"]
                ),
                "ppe_image_available": bool(
                    first_image["ppe_annotated_image_url"]
                ),
            }

        return {
            "message": "AI Agent inspection completed successfully.",

            "execution_id": execution.id,
            "id": execution.id,

            "execution_name": execution.execution_name,
            "project_id": execution.project_id,
            "project_name": project.name if project else None,
            "location": execution.location,
            "notes": execution.notes,

            "status": execution.status,

            "execution_mode": execution.execution_mode,
            "selected_agents": execution.selected_agents,
            "supporting_agents": execution.supporting_agents,
            "execution_plan": execution.execution_plan,

            "image_count": execution.image_count,
            "images": image_urls,

            "original_images": saved_images,
            "annotated_images": annotated_images,
            "ppe_images": ppe_images,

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
            "workflow_results": workflow_results,

            "report_url": execution.report_url,
        }

    except HTTPException as exc:
        db.rollback()
        if execution is not None:
            try:
                failed_execution = (
                    db.query(AgentExecution)
                    .filter(
                        AgentExecution.id == execution.id,
                        AgentExecution.user_id == current_user.id,
                    )
                    .first()
                )

                if failed_execution:
                    failed_execution.status = "Failed"
                    failed_execution.error_message = str(exc.detail)
                    failed_execution.completed_at = datetime.utcnow()
                    db.commit()

            except Exception:
                db.rollback()
                logger.exception(
                    "Could not save failed execution status."
                )
        raise

    except Exception as exc:
        logger.exception(
            "AI Agent inspection execution failed."
        )

        db.rollback()

        if execution is not None:
            try:
                failed_execution = (
                    db.query(AgentExecution)
                    .filter(
                        AgentExecution.id == execution.id,
                        AgentExecution.user_id == current_user.id,
                    )
                    .first()
                )

                if failed_execution:
                    failed_execution.status = "Failed"
                    failed_execution.error_message = str(exc)
                    failed_execution.completed_at = datetime.utcnow()
                    db.commit()

            except Exception:
                db.rollback()
                logger.exception(
                    "Could not save failed execution status."
                )

        raise HTTPException(
            status_code=500,
            detail=f"AI Agent execution failed: {str(exc)}",
        ) from exc

    finally:
        for uploaded_file in files or []:
            try:
                await uploaded_file.close()
            except Exception:
                logger.exception(
                    "Failed to close uploaded image."
                )

# ==================================================
# SAVE / UPDATE AN AGENT EXECUTION STEP
# ==================================================
@router.post("/executions/{execution_id}/steps")
def save_execution_step(
    execution_id: int,
    payload: dict = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    execution = get_user_execution(
        execution_id,
        current_user,
        db,
    )

    agent_name = payload.get("agent_name")
    sequence = payload.get("sequence")

    if not agent_name:
        raise HTTPException(
            status_code=400,
            detail="agent_name is required.",
        )

    if not isinstance(sequence, int) or sequence < 0:
        raise HTTPException(
            status_code=400,
            detail="A valid sequence number is required.",
        )

    step = (
        db.query(AgentExecutionStep)
        .filter(
            AgentExecutionStep.execution_id == execution_id,
            AgentExecutionStep.sequence == sequence,
        )
        .first()
    )

    if step is None:
        step = AgentExecutionStep(
            execution_id=execution_id,
            agent_name=agent_name,
            sequence=sequence,
        )
        db.add(step)

    step.agent_name = agent_name
    step.display_name = payload.get("display_name")
    step.status = payload.get("status", "Completed")
    step.input_data = payload.get("input_data")
    step.output_data = payload.get("output_data")
    step.error_message = payload.get("error_message")

    if payload.get("started_at"):
        step.started_at = datetime.fromisoformat(
            payload["started_at"]
        )
    elif step.started_at is None:
        step.started_at = datetime.utcnow()

    if step.status in ("Completed", "Failed", "Skipped"):
        step.completed_at = datetime.utcnow()

    db.commit()
    db.refresh(step)

    return {
        "message": "Agent execution step saved.",
        "step_id": step.id,
        "execution_id": execution_id,
        "agent_name": step.agent_name,
        "status": step.status,
    }


# ==================================================
# COMPLETE OR UPDATE EXECUTION
# ==================================================
@router.patch("/executions/{execution_id}")
def update_execution(
    execution_id: int,
    payload: dict = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    execution = get_user_execution(
        execution_id,
        current_user,
        db,
    )

    allowed_fields = {
        "execution_name",
        "location",
        "notes",
        "execution_mode",
        "selected_agents",
        "execution_plan",
        "supporting_agents",
        "status",
        "error_message",
        "image_count",
        "original_images",
        "annotated_images",
        "ppe_images",
        "workflow_results",
        "inspection_report",
        "report_file_path",
        "report_url",
    }

    for field, value in payload.items():
        if field not in allowed_fields:
            continue

        setattr(execution, field, value)

    if payload.get("status") in ("Completed", "Failed"):
        execution.completed_at = datetime.utcnow()

    db.commit()
    db.refresh(execution)

    return {
        "message": "Agent execution updated successfully.",
        "execution_id": execution.id,
        "status": execution.status,
    }

# ==================================================
# AGENT STUDIO DASHBOARD OVERVIEW
# ==================================================
@router.get("/dashboard/overview")
def get_agent_studio_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # ------------------------------------------
    # 1. TOTAL EXECUTIONS
    # ------------------------------------------
    total_executions = db.query(AgentExecution).filter(
        AgentExecution.user_id == current_user.id
    ).count()
    # ------------------------------------------
    # 2. TOTAL PROJECTS
    # ------------------------------------------
    project_query = db.query(Project).filter(
        Project.user_id == current_user.id
    )
    total_projects = project_query.count()
    # ------------------------------------------
    # 3. ACTIVE PROJECTS
    # ------------------------------------------
    active_projects = project_query.filter(
        func.lower(func.coalesce(Project.status, "")) == "active"
    ).count()
    # ------------------------------------------
    # 4. FIVE MOST RECENT EXECUTIONS
    # ------------------------------------------
    recent_records = (
        db.query(
            AgentExecution,
            Project.name.label("project_name"),
        )
        .outerjoin(
            Project,
            AgentExecution.project_id == Project.id,
        )
        .filter(
            AgentExecution.user_id == current_user.id
        )
        .order_by(
            AgentExecution.created_at.desc()
        )
        .limit(5)
        .all()
    )

    recent_executions = []
    for execution, project_name in recent_records:
        recent_executions.append({
            "id": execution.id,
            "execution_name": execution.execution_name,
            "project_id": execution.project_id,
            "project_name": project_name,
            "selected_agents": execution.selected_agents or [],
            "status": execution.status,
            "created_at": (
                execution.created_at.isoformat()
                if execution.created_at else None
            ),
            "started_at": (
                execution.started_at.isoformat()
                if execution.started_at else None
            ),
            "completed_at": (
                execution.completed_at.isoformat()
                if execution.completed_at else None
            ),
        })
    # ------------------------------------------
    # 5. FINAL DASHBOARD RESPONSE
    # ------------------------------------------
    return {
        "statistics": {
            "total_executions": total_executions,
            "total_projects": total_projects,
            "active_projects": active_projects,
        },
        "recent_executions": recent_executions,
    }

# ==================================================
# AGENT STUDIO DASHBOARD STATISTICS
# ==================================================
@router.get("/dashboard/statistics")
def get_dashboard_statistics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # ------------------------------------------
    # 1. TOTAL EXECUTIONS FROM EXECUTION HISTORY
    # ------------------------------------------
    total_executions = db.query(AgentExecution).filter(
        AgentExecution.user_id == current_user.id
    ).count()
    # ------------------------------------------
    # 2. TOTAL PROJECTS
    # ------------------------------------------
    total_projects = db.query(Project).filter(
        Project.user_id == current_user.id
    ).count()
    # ------------------------------------------
    # 3. ACTIVE PROJECTS
    # ------------------------------------------
    active_projects = db.query(Project).filter(
        Project.user_id == current_user.id,
        func.lower(Project.status) == "active"
    ).count()
    # ------------------------------------------
    # 4. TOTAL AVAILABLE AGENTS
    # ------------------------------------------
    available_agents = [
        "safety",
        "risk"
        "compliance",
        "insurance",
        "reporting",
    ]
    total_agents = len(available_agents)
    # ------------------------------------------
    # FINAL RESPONSE
    # ------------------------------------------
    return {
        "total_executions": total_executions,
        "total_projects": total_projects,
        "active_projects": active_projects,
        "total_agents": total_agents,
    }

# ==================================================
# EXECUTION HISTORY
# ==================================================
@router.get("/executions")
def get_execution_history(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    status: str | None = Query(None),
    project_id: int | None = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    query = db.query(AgentExecution).filter(
        AgentExecution.user_id == current_user.id
    )

    if status:
        query = query.filter(
            AgentExecution.status == status
        )

    if project_id is not None:
        query = query.filter(
            AgentExecution.project_id == project_id
        )

    total = query.count()

    executions = (
        query
        .order_by(AgentExecution.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    return {
        "total": total,
        "skip": skip,
        "limit": limit,
        "executions": [
            execution_to_dict(item)
            for item in executions
        ],
    }

# ==================================================
# GET ONE EXECUTION
# ==================================================
@router.get("/executions/{execution_id}")
def get_execution_details(
    execution_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    execution = get_user_execution(
        execution_id,
        current_user,
        db,
    )

    return execution_to_dict(execution)

# ==================================================
# GET EXECUTION IMAGE
# ==================================================

@router.get("/executions/{execution_id}/images/{image_index}/{image_type}")
def get_execution_image(
    execution_id: int,
    image_index: int,
    image_type: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    execution = get_user_execution(
        execution_id,
        current_user,
        db,
    )

    if image_index < 0 or image_index >= execution.image_count:
        raise HTTPException(
            status_code=404,
            detail="Image not found.",
        )

    if image_type == "original":
        images = execution.original_images or []
    elif image_type == "annotated":
        images = execution.annotated_images or []
    elif image_type == "ppe":
        images = execution.ppe_images or []
    else:
        raise HTTPException(
            status_code=400,
            detail="Invalid image type.",
        )

    image_record = next(
        (
            item for item in images
            if isinstance(item, dict)
            and item.get("index") == image_index
        ),
        None,
    )

    if not image_record or not image_record.get("path"):
        raise HTTPException(
            status_code=404,
            detail="Image file not found.",
        )

    image_path = safe_execution_path(
        image_record["path"]
    )

    if image_path is None or not image_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Image file not found.",
        )

    return FileResponse(image_path)

# ==================================================
# GET FINAL INSPECTION REPORT
# ==================================================

@router.get("/executions/{execution_id}/report")
def get_execution_report(
    execution_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    execution = get_user_execution(
        execution_id,
        current_user,
        db,
    )

    if not execution.inspection_report:
        raise HTTPException(
            status_code=404,
            detail="Inspection report is not available yet.",
        )

    return {
        "execution_id": execution.id,
        "execution_name": execution.execution_name,
        "status": execution.status,
        "inspection_report": execution.inspection_report,
        "workflow_results": execution.workflow_results,
        "original_images": execution.original_images or [],
        "annotated_images": execution.annotated_images or [],
        "ppe_images": execution.ppe_images or [],
    }


# ==================================================
# DOWNLOAD FINAL PDF REPORT
# ==================================================

@router.get("/executions/{execution_id}/report/download")
def download_execution_report(
    execution_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    execution = get_user_execution(
        execution_id,
        current_user,
        db,
    )

    if not execution.report_file_path:
        raise HTTPException(
            status_code=404,
            detail="PDF report is not available.",
        )

    report_path = safe_execution_path(
        execution.report_file_path
    )

    if report_path is None or not report_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="PDF report file was not found.",
        )

    if not report_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="PDF report file was not found.",
        )

    return FileResponse(
        path=str(report_path),
        media_type="application/pdf",
        filename=f"agent_execution_{execution.id}_report.pdf",
    )


# ==================================================
# DELETE EXECUTION HISTORY RECORD
# ==================================================

@router.delete("/executions/{execution_id}")
def delete_execution(
    execution_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    execution = get_user_execution(
        execution_id,
        current_user,
        db,
    )

    db.delete(execution)
    db.commit()

    return {
        "message": "Agent execution deleted successfully.",
        "execution_id": execution_id,
    }
