from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    JSON,
)

from app.database import Base


class CompanyPolicy(Base):
    """
    Company-specific safety and operational policies.

    Policies can be assigned globally to a company or optionally
    associated with a particular project.
    """

    __tablename__ = "company_policies"

    id = Column(Integer, primary_key=True, index=True)

    # Company/user who owns this policy
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Optional project-specific policy
    project_id = Column(
        Integer,
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )

    # Policy information
    policy_name = Column(
        String(255),
        nullable=False,
    )

    policy_code = Column(
        String(100),
        nullable=True,
        index=True,
    )

    category = Column(
        String(100),
        nullable=False,
        index=True,
    )

    description = Column(
        Text,
        nullable=False,
    )

    # Actual policy requirements stored as structured JSON
    rules = Column(
        JSON,
        nullable=False,
        default=dict,
    )

    # Policy enforcement configuration
    severity = Column(
        String(50),
        nullable=False,
        default="Medium",
    )

    is_mandatory = Column(
        Boolean,
        nullable=False,
        default=True,
    )

    requires_human_review = Column(
        Boolean,
        nullable=False,
        default=False,
    )

    # Policy lifecycle
    is_active = Column(
        Boolean,
        nullable=False,
        default=True,
        index=True,
    )

    effective_date = Column(
        DateTime,
        nullable=True,
    )

    expiry_date = Column(
        DateTime,
        nullable=True,
    )

    created_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
    )

    updated_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )

    def __repr__(self):
        return (
            f"<CompanyPolicy("
            f"id={self.id}, "
            f"name='{self.policy_name}', "
            f"category='{self.category}')>"
        )
