
from pathlib import Path
import shutil

from app.models import Project, InspectionRecord

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.database import get_db
# from app.models import Project
from app.routes.auth import get_current_user


router = APIRouter(prefix="/projects", tags=["Projects"])

# --------------------------------------------------
# PROJECT STORAGE
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parents[2]
PROJECT_STORAGE_DIR = BASE_DIR / "project"


def create_project_directories(project_id: int) -> Path:
    """
    Create storage directories for a newly created project.
    """

    project_dir = PROJECT_STORAGE_DIR / str(project_id)

    directories = [
        project_dir / "safety_check",
        project_dir / "compliance",
        project_dir / "reports",
    ]

    for directory in directories:
        directory.mkdir(parents=True, exist_ok=True)

    return project_dir

# --------------------------------------------------
# Request Schemas
# --------------------------------------------------

class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    project_code: str = Field(min_length=1, max_length=50)
    description: str = Field(min_length=1, max_length=1000)

    type: str
    manager: str
    workers: int = Field(ge=1)

    site_address: str
    city: str
    state: str
    pin_code: str = Field(min_length=6, max_length=10)

    status: str = "Planning"
    start_date: str
    due_date: str

    project_budget: int | None = Field(default=None, ge=1)


class ProjectUpdate(BaseModel):
    name: str | None = None
    project_code: str | None = None
    description: str | None = None
    type: str | None = None
    manager: str | None = None
    workers: int | None = Field(default=None, ge=1)

    site_address: str | None = None
    city: str | None = None
    state: str | None = None
    pin_code: str | None = None

    status: str | None = None
    start_date: str | None = None
    due_date: str | None = None

    project_budget: int | None = Field(default=None, ge=1)


# --------------------------------------------------
# Response Schema
# --------------------------------------------------

class ProjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    project_code: str
    description: str

    type: str
    manager: str
    workers: int

    site_address: str
    city: str
    state: str
    pin_code: str

    status: str
    start_date: str
    due_date: str

    project_budget: int | None = None


# --------------------------------------------------
# Authentication Helper
# --------------------------------------------------

def get_user_id(current_user) -> int:
    user_id = (
        current_user.get("id")
        if isinstance(current_user, dict)
        else getattr(current_user, "id", None)
    )

    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authenticated user.",
        )

    return int(user_id)


# --------------------------------------------------
# List Projects
# --------------------------------------------------

@router.get("/", response_model=list[ProjectResponse])
def list_projects(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    return (
        db.query(Project)
        .filter(Project.user_id == user_id)
        .order_by(Project.id.desc())
        .all()
    )


# --------------------------------------------------
# Create Project
# --------------------------------------------------

@router.post(
    "/",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    allowed_statuses = {
        "Planning",
        "Active",
        "On Hold",
        "Completed",
    }

    if payload.status not in allowed_statuses:
        raise HTTPException(
            status_code=422,
            detail="Invalid project status.",
        )

    project = Project(
        name=payload.name.strip(),
        project_code=payload.project_code.strip(),
        description=payload.description.strip(),
        type=payload.type,
        manager=payload.manager.strip(),
        workers=payload.workers,
        site_address=payload.site_address.strip(),
        city=payload.city.strip(),
        state=payload.state.strip(),
        pin_code=payload.pin_code.strip(),
        status=payload.status,
        start_date=payload.start_date,
        due_date=payload.due_date,
        project_budget=payload.project_budget,
        user_id=user_id,
    )

    db.add(project)
    project_dir = None

    try:
        # Generate the database project ID first.
        db.flush()

        # Create project storage directories.
        project_dir = create_project_directories(project.id)

        # Commit the project record.
        db.commit()
        db.refresh(project)

    except Exception:
        db.rollback()

        # Remove newly created storage if project creation fails.
        if project_dir and project_dir.exists():
            shutil.rmtree(project_dir)

        raise

    return project


# --------------------------------------------------
# Update Project
# --------------------------------------------------

@router.patch("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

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
            detail="Project not found.",
        )

    updates = payload.model_dump(exclude_unset=True)

    allowed_statuses = {
        "Planning",
        "Active",
        "On Hold",
        "Completed",
    }

    if (
        "status" in updates
        and updates["status"] not in allowed_statuses
    ):
        raise HTTPException(
            status_code=422,
            detail="Invalid project status.",
        )

    for field, value in updates.items():
        setattr(project, field, value)

    db.commit()
    db.refresh(project)

    return project


# --------------------------------------------------
# Delete Project
# --------------------------------------------------

@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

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
            detail="Project not found.",
        )

    # Check whether the project has associated inspections.
    existing_inspections = (
        db.query(InspectionRecord)
        .filter(InspectionRecord.project_id == project_id)
        .first()
    )

    if existing_inspections:
        raise HTTPException(
            status_code=409,
            detail=(
                "This project contains inspection records. "
                "Archive or transfer its inspections before deleting the project."
            ),
        )

    db.delete(project)
    db.commit()

    return {
        "message": "Project deleted successfully."
    }
