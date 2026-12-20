from sqlalchemy import Column, Integer, String, Text, DateTime
from datetime import datetime

from app.database import Base


class ComplianceRequirement(Base):
    __tablename__ = "compliance_requirements"

    id = Column(Integer, primary_key=True, index=True)
    requirement = Column(String(255), nullable=False)
    category = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String(50), default="Pending", nullable=False)
    priority = Column(String(50), default="Medium", nullable=False)
    due_date = Column(String(100), default="Not scheduled")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)