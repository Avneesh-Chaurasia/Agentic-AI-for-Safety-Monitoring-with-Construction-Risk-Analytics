# backend/models/compliance_assessment.py

from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.types import JSON
from datetime import datetime

from app.database import Base


class ComplianceAssessment(Base):
    __tablename__ = "compliance_assessments"

    __table_args__ = (
        UniqueConstraint(
            "inspection_id",
            "requirement_id",
            name="uq_inspection_requirement",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

    project_id = Column(
        Integer,
        ForeignKey("projects.id"),
        nullable=True,
        index=True,
    )

    inspection_id = Column(
        Integer,
        ForeignKey("inspections.id"),
        nullable=False,
        index=True,
    )

    requirement_id = Column(
        Integer,
        ForeignKey("compliance_requirements.id"),
        nullable=False,
        index=True,
    )

    assessment = Column(String(50), nullable=False)

    suggested_status = Column(
        String(50),
        default="Needs Review",
        nullable=False,
    )

    priority = Column(String(50), nullable=True)

    matched_categories = Column(JSON, nullable=True)

    evidence = Column(JSON, nullable=True)

    explanation = Column(Text, nullable=True)

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )