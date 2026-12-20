from datetime import datetime
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    JSON,
    DateTime,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database import Base

# ==================================================
# AI AGENT EXECUTION
# ==================================================
class AgentExecution(Base):
    __tablename__ = "agent_executions"
    id = Column(Integer, primary_key=True, index=True)
    # Ownership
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

    # Inspection information
    execution_name = Column(String(150), nullable=True)
    location = Column(String(200), nullable=True)
    notes = Column(Text, nullable=True)

    # Execution configuration
    execution_mode = Column(
        String(30),
        nullable=False,
        default="all",
    )

    selected_agents = Column(JSON, nullable=False, default=list)
    execution_plan = Column(JSON, nullable=False, default=list)
    supporting_agents = Column(JSON, nullable=True, default=list)

    # Execution status
    status = Column(
        String(30),
        nullable=False,
        default="Running",
        index=True,
    )

    error_message = Column(Text, nullable=True)

    # Image information
    image_count = Column(Integer, nullable=False, default=0)

    original_images = Column(JSON, nullable=False, default=list)
    annotated_images = Column(JSON, nullable=False, default=list)
    ppe_images = Column(JSON, nullable=False, default=list)

    # Complete workflow output
    workflow_results = Column(JSON, nullable=True)

    # Final Reporting Agent output
    inspection_report = Column(JSON, nullable=True)

    # Generated report file
    report_file_path = Column(Text, nullable=True)
    report_url = Column(Text, nullable=True)

    # Execution timestamps
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
        index=True,
    )

    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
    )

    # Individual agent execution records
    steps = relationship(
        "AgentExecutionStep",
        back_populates="execution",
        cascade="all, delete-orphan",
        order_by="AgentExecutionStep.sequence",
    )


# ==================================================
# AI AGENT EXECUTION STEPS
# One record per executed workflow node
# ==================================================

class AgentExecutionStep(Base):
    __tablename__ = "agent_execution_steps"

    id = Column(Integer, primary_key=True, index=True)

    execution_id = Column(
        Integer,
        ForeignKey(
            "agent_executions.id",
            ondelete="CASCADE",
        ),
        nullable=False,
        index=True,
    )

    # Agent information
    agent_name = Column(String(100), nullable=False)
    display_name = Column(String(150), nullable=True)

    sequence = Column(Integer, nullable=False)

    # Agent execution status
    status = Column(
        String(30),
        nullable=False,
        default="Pending",
    )

    # Agent inputs and outputs
    input_data = Column(JSON, nullable=True)
    output_data = Column(JSON, nullable=True)

    error_message = Column(Text, nullable=True)

    # Timing
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    # Relationship
    execution = relationship(
        "AgentExecution",
        back_populates="steps",
    )

    __table_args__ = (
        UniqueConstraint(
            "execution_id",
            "sequence",
            name="uq_agent_execution_step_sequence",
        ),
    )
