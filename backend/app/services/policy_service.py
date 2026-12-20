# backend/app/services/policy_service.py

from datetime import date
from typing import Any, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.policy import CompanyPolicy
from app.models import Project


class PolicyService:
    """Business logic for managing company safety policies."""

    # -----------------------------------------------------
    # Validation helpers
    # -----------------------------------------------------

    @staticmethod
    def validate_dates(
        effective_date: Optional[date],
        expiry_date: Optional[date],
    ) -> None:
        if (
            effective_date
            and expiry_date
            and expiry_date < effective_date
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Expiry date cannot be earlier than effective date.",
            )

    @staticmethod
    def validate_project(
        db: Session,
        user_id: int,
        project_id: Optional[int],
    ) -> None:
        if project_id is None:
            return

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

    @staticmethod
    def get_policy(
        db: Session,
        user_id: int,
        policy_id: int,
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

    @staticmethod
    def check_duplicate_code(
        db: Session,
        user_id: int,
        policy_code: str,
        exclude_policy_id: Optional[int] = None,
    ) -> None:
        query = db.query(CompanyPolicy).filter(
            CompanyPolicy.user_id == user_id,
            CompanyPolicy.policy_code == policy_code,
        )

        if exclude_policy_id is not None:
            query = query.filter(
                CompanyPolicy.id != exclude_policy_id
            )

        if query.first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A policy with this policy code already exists.",
            )

    # -----------------------------------------------------
    # Create policy
    # -----------------------------------------------------

    @staticmethod
    def create_policy(
        db: Session,
        user_id: int,
        policy_data: dict[str, Any],
    ) -> CompanyPolicy:
        PolicyService.validate_dates(
            policy_data.get("effective_date"),
            policy_data.get("expiry_date"),
        )

        PolicyService.validate_project(
            db,
            user_id,
            policy_data.get("project_id"),
        )

        PolicyService.check_duplicate_code(
            db,
            user_id,
            policy_data["policy_code"],
        )

        policy = CompanyPolicy(
            user_id=user_id,
            **policy_data,
        )

        try:
            db.add(policy)
            db.commit()
            db.refresh(policy)
            return policy
        except Exception:
            db.rollback()
            raise

    # -----------------------------------------------------
    # List policies
    # -----------------------------------------------------

    @staticmethod
    def list_policies(
        db: Session,
        user_id: int,
        project_id: Optional[int] = None,
        category: Optional[str] = None,
        active_only: bool = True,
    ) -> list[CompanyPolicy]:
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

    # -----------------------------------------------------
    # Update policy
    # -----------------------------------------------------

    @staticmethod
    def update_policy(
        db: Session,
        user_id: int,
        policy_id: int,
        update_data: dict[str, Any],
    ) -> CompanyPolicy:
        policy = PolicyService.get_policy(
            db,
            user_id,
            policy_id,
        )

        effective_date = update_data.get(
            "effective_date",
            policy.effective_date,
        )

        expiry_date = update_data.get(
            "expiry_date",
            policy.expiry_date,
        )

        PolicyService.validate_dates(
            effective_date,
            expiry_date,
        )

        project_id = update_data.get(
            "project_id",
            policy.project_id,
        )

        PolicyService.validate_project(
            db,
            user_id,
            project_id,
        )

        policy_code = update_data.get("policy_code")

        if policy_code:
            PolicyService.check_duplicate_code(
                db,
                user_id,
                policy_code,
                exclude_policy_id=policy_id,
            )

        try:
            for field, value in update_data.items():
                setattr(policy, field, value)

            db.commit()
            db.refresh(policy)
            return policy
        except Exception:
            db.rollback()
            raise

    # -----------------------------------------------------
    # Activate / deactivate policy
    # -----------------------------------------------------

    @staticmethod
    def set_policy_status(
        db: Session,
        user_id: int,
        policy_id: int,
        is_active: bool,
    ) -> CompanyPolicy:
        policy = PolicyService.get_policy(
            db,
            user_id,
            policy_id,
        )

        policy.is_active = is_active

        try:
            db.commit()
            db.refresh(policy)
            return policy
        except Exception:
            db.rollback()
            raise

    # -----------------------------------------------------
    # Delete policy
    # -----------------------------------------------------

    @staticmethod
    def delete_policy(
        db: Session,
        user_id: int,
        policy_id: int,
    ) -> None:
        policy = PolicyService.get_policy(
            db,
            user_id,
            policy_id,
        )

        try:
            db.delete(policy)
            db.commit()
        except Exception:
            db.rollback()
            raise
