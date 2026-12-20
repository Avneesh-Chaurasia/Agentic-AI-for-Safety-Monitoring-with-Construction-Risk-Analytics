# backend/app/routes/policies.py
from app.services.policy_service import PolicyService
from app.services.safety_policies import get_all_safety_policies
from datetime import date
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.policy import CompanyPolicy
from app.routes.auth import get_current_user


router = APIRouter(
    prefix="/policies",
    tags=["Company Policies"],
)

@router.get("/defaults")
def list_default_safety_policies(
    current_user=Depends(get_current_user),
):
    """
    Return the default construction safety policy library
    defined in app/services/safety_policies.py.
    """
    return get_all_safety_policies()

@router.get("/inspection-options")
def list_inspection_policy_options(
    current_user=Depends(get_current_user),
):
    """
    Return all predefined safety policies grouped by category,
    including total policy and category counts.
    """
    policies = get_all_safety_policies()

    grouped_policies = {}

    for policy in policies:
        category = policy["category"]

        if category not in grouped_policies:
            grouped_policies[category] = []

        grouped_policies[category].append({
            "policy_code": policy["policy_code"],
            "policy_name": policy["policy_name"],
            "category": policy["category"],
            "description": policy["description"],
            "severity": policy["severity"],
            "is_mandatory": policy["is_mandatory"],
            "requires_human_review": policy["requires_human_review"],
            "rules": policy["rules"],
        })

    categories = [
        {
            "category": category,
            "count": len(category_policies),
            "policies": category_policies,
        }
        for category, category_policies in grouped_policies.items()
    ]

    return {
        "total_policies": len(policies),
        "total_categories": len(categories),
        "categories": categories,
    }

# ---------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------

class PolicyCreate(BaseModel):
    policy_name: str = Field(..., min_length=2, max_length=200)
    policy_code: str = Field(..., min_length=2, max_length=100)
    category: str = Field(..., min_length=2, max_length=100)

    description: Optional[str] = None
    rules: dict[str, Any] = Field(default_factory=dict)

    severity: str = Field(default="Medium", max_length=50)
    is_mandatory: bool = True
    requires_human_review: bool = False
    is_active: bool = True

    project_id: Optional[int] = None
    effective_date: Optional[date] = None
    expiry_date: Optional[date] = None


class PolicyUpdate(BaseModel):
    policy_name: Optional[str] = Field(None, min_length=2, max_length=200)
    policy_code: Optional[str] = Field(None, min_length=2, max_length=100)
    category: Optional[str] = Field(None, min_length=2, max_length=100)

    description: Optional[str] = None
    rules: Optional[dict[str, Any]] = None

    severity: Optional[str] = Field(None, max_length=50)
    is_mandatory: Optional[bool] = None
    requires_human_review: Optional[bool] = None
    is_active: Optional[bool] = None

    project_id: Optional[int] = None
    effective_date: Optional[date] = None
    expiry_date: Optional[date] = None


class PolicyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    project_id: Optional[int] = None

    policy_name: str
    policy_code: str
    category: str
    description: Optional[str] = None
    rules: dict[str, Any]

    severity: str
    is_mandatory: bool
    requires_human_review: bool
    is_active: bool

    effective_date: Optional[date] = None
    expiry_date: Optional[date] = None


# ---------------------------------------------------------
# Helper Functions
# ---------------------------------------------------------

def get_user_id(current_user) -> int:
    """
    Supports the common authentication pattern where current_user
    is either a User ORM object or a dictionary.
    """

    if isinstance(current_user, dict):
        user_id = current_user.get("id")
    else:
        user_id = getattr(current_user, "id", None)

    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unable to identify authenticated user.",
        )

    return int(user_id)


def get_owned_policy(
    policy_id: int,
    user_id: int,
    db: Session,
) -> CompanyPolicy:
    policy = (
        db.query(CompanyPolicy)
        .filter(
            CompanyPolicy.id == policy_id,
            CompanyPolicy.user_id == user_id,
        )
        .first()
    )

    if not policy:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Policy not found.",
        )

    return policy


def validate_policy_dates(
    effective_date: Optional[date],
    expiry_date: Optional[date],
):
    if effective_date and expiry_date and expiry_date < effective_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Expiry date cannot be earlier than effective date.",
        )


def validate_project_ownership(
    project_id: Optional[int],
    user_id: int,
    db: Session,
):
    """
    If a policy is associated with a project, verify that the
    project belongs to the authenticated user.
    """

    if project_id is None:
        return

    from app.models import Project

    project = (
        db.query(Project)
        .filter(
            Project.id == project_id,
            Project.user_id == user_id,
        )
        .first()
    )

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found or access denied.",
        )


# ---------------------------------------------------------
# Create Policy
# ---------------------------------------------------------

@router.post(
    "",
    response_model=PolicyResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_policy(
    policy_data: PolicyCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    validate_policy_dates(
        policy_data.effective_date,
        policy_data.expiry_date,
    )

    validate_project_ownership(
        policy_data.project_id,
        user_id,
        db,
    )

    # Prevent duplicate policy codes for the same user.
    existing_policy = (
        db.query(CompanyPolicy)
        .filter(
            CompanyPolicy.user_id == user_id,
            CompanyPolicy.policy_code == policy_data.policy_code,
        )
        .first()
    )

    if existing_policy:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A policy with this policy code already exists.",
        )

    policy = CompanyPolicy(
        user_id=user_id,
        **policy_data.model_dump(),
    )

    db.add(policy)
    db.commit()
    db.refresh(policy)

    return policy


# ---------------------------------------------------------
# List Policies
# ---------------------------------------------------------

@router.get(
    "",
    response_model=list[PolicyResponse],
)
def list_policies(
    project_id: Optional[int] = Query(None),
    category: Optional[str] = Query(None),
    active_only: bool = Query(True),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    query = db.query(CompanyPolicy).filter(
        CompanyPolicy.user_id == user_id
    )

    if project_id is not None:
        query = query.filter(
            CompanyPolicy.project_id == project_id
        )

    if category:
        query = query.filter(
            CompanyPolicy.category == category
        )

    if active_only:
        query = query.filter(
            CompanyPolicy.is_active.is_(True)
        )

    return query.order_by(
        CompanyPolicy.created_at.desc()
    ).all()


# ---------------------------------------------------------
# Get Single Policy
# ---------------------------------------------------------

@router.get(
    "/{policy_id}",
    response_model=PolicyResponse,
)
def get_policy(
    policy_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    return get_owned_policy(
        policy_id=policy_id,
        user_id=user_id,
        db=db,
    )


# ---------------------------------------------------------
# Update Policy
# ---------------------------------------------------------

@router.put(
    "/{policy_id}",
    response_model=PolicyResponse,
)
def update_policy(
    policy_id: int,
    policy_data: PolicyUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    policy = get_owned_policy(
        policy_id=policy_id,
        user_id=user_id,
        db=db,
    )

    update_data = policy_data.model_dump(exclude_unset=True)

    new_effective_date = update_data.get(
        "effective_date",
        policy.effective_date,
    )

    new_expiry_date = update_data.get(
        "expiry_date",
        policy.expiry_date,
    )

    validate_policy_dates(
        new_effective_date,
        new_expiry_date,
    )

    new_project_id = update_data.get(
        "project_id",
        policy.project_id,
    )

    validate_project_ownership(
        new_project_id,
        user_id,
        db,
    )

    # Check duplicate policy code if it is being changed.
    new_policy_code = update_data.get("policy_code")

    if new_policy_code:
        duplicate = (
            db.query(CompanyPolicy)
            .filter(
                CompanyPolicy.user_id == user_id,
                CompanyPolicy.policy_code == new_policy_code,
                CompanyPolicy.id != policy_id,
            )
            .first()
        )

        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another policy already uses this policy code.",
            )

    for field, value in update_data.items():
        setattr(policy, field, value)

    db.commit()
    db.refresh(policy)

    return policy


# ---------------------------------------------------------
# Deactivate Policy
# ---------------------------------------------------------

@router.patch(
    "/{policy_id}/deactivate",
    response_model=PolicyResponse,
)
def deactivate_policy(
    policy_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    policy = get_owned_policy(
        policy_id=policy_id,
        user_id=user_id,
        db=db,
    )

    policy.is_active = False

    db.commit()
    db.refresh(policy)

    return policy


# ---------------------------------------------------------
# Reactivate Policy
# ---------------------------------------------------------

@router.patch(
    "/{policy_id}/activate",
    response_model=PolicyResponse,
)
def activate_policy(
    policy_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    policy = get_owned_policy(
        policy_id=policy_id,
        user_id=user_id,
        db=db,
    )

    policy.is_active = True

    db.commit()
    db.refresh(policy)

    return policy


# ---------------------------------------------------------
# Delete Policy
# ---------------------------------------------------------

@router.delete(
    "/{policy_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_policy(
    policy_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user_id = get_user_id(current_user)

    policy = get_owned_policy(
        policy_id=policy_id,
        user_id=user_id,
        db=db,
    )

    db.delete(policy)
    db.commit()

    return None