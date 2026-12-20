from datetime import datetime
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Integer,
    JSON,
    String,
    ForeignKey,
    Text,
)
from app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(254), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)

    # Organization information
    company_name = Column(String(200), nullable=True)
    employee_role = Column(String(100), nullable=True)

    # Authentication provider
    google_id = Column(String(255), unique=True, nullable=True)
    auth_provider = Column(
        String(20),
        default="local",
        nullable=False,
    )

    is_active = Column(Boolean, default=True, nullable=False)

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

class InspectionRecord(Base):
    __tablename__ = "inspections"

    id = Column(Integer, primary_key=True, index=True)

    # Ownership
    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

    # Inspection Images
    original_image = Column(String, nullable=False)
    annotated_image = Column(String, nullable=False)

    # Detection and Risk Analysis
    detections = Column(JSON, nullable=False)
    risk_score = Column(Integer, nullable=False)
    risk_level = Column(String, nullable=False)
    recommendations = Column(JSON, nullable=False)
    safety_assessment = Column(JSON, nullable=True)

    # Persistent Risk Status
    status = Column(
        String(30),
        default="Open",
        nullable=False,
    )

    # Project Association
    project_id = Column(
        Integer,
        ForeignKey("projects.id"),
        nullable=True,
    )

    # Inspection Information
    inspection_name = Column(String(120), nullable=True)
    location = Column(String(200), nullable=True)
    notes = Column(Text, nullable=True)

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)

    # Project Information
    name = Column(String(200), nullable=False)
    project_code = Column(String(50), nullable=False)
    description = Column(String(1000), nullable=False)

    # Project Details
    type = Column(String(100), nullable=False)
    manager = Column(String(150), nullable=False)
    workers = Column(Integer, default=1, nullable=False)

    # Site Address
    site_address = Column(String(300), nullable=False)
    city = Column(String(100), nullable=False)
    state = Column(String(100), nullable=False)
    pin_code = Column(String(10), nullable=False)

    # Project Timeline
    status = Column(String(50), default="Planning", nullable=False)
    start_date = Column(String(30), nullable=False)
    due_date = Column(String(30), nullable=False)

    # Optional Financial Information
    project_budget = Column(Integer, nullable=True)

    # Ownership
    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

# --------------------------------------------------
# AI CHAT DATABASE MODELS
# --------------------------------------------------
class ChatConversation(Base):
    """
    Stores individual AI Chat conversations.
    Each conversation belongs to a user and can
    optionally be associated with a project.
    """
    __tablename__ = "chat_conversations"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    # Conversation owner
    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

    # Optional project association
    project_id = Column(
        Integer,
        ForeignKey("projects.id"),
        nullable=True,
        index=True,
    )

    # Conversation information
    title = Column(
        String(200),
        default="New Chat",
        nullable=False,
    )

    is_pinned = Column(
        Boolean,
        default=False,
        nullable=False,
    )

    # Timestamps
    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
    )

    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False,
        index=True,
    )

class ChatMessage(Base):
    """
    Stores individual messages inside a conversation.
    Supported roles:
    - user
    - assistant
    - tool
    """
    __tablename__ = "chat_messages"
    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    # Parent conversation
    conversation_id = Column(
        Integer,
        ForeignKey("chat_conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Message information
    role = Column(
        String(20),
        nullable=False,
    )

    content = Column(
        Text,
        nullable=False,
    )

    # Optional metadata for tool calls, model information,
    # token usage, and other message-related details.
    message_metadata = Column(
        "metadata",
        JSON,
        nullable=True,
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False,
        index=True,
    )
