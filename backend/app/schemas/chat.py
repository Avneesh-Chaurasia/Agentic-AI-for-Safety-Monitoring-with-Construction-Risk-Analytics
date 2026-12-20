
from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


# --------------------------------------------------
# MESSAGE SCHEMAS
# --------------------------------------------------

class ChatMessageCreate(BaseModel):
    """Request body for sending a message."""

    content: str = Field(
        ...,
        min_length=1,
        max_length=12000,
    )


class ChatMessageResponse(BaseModel):
    """Message returned by the API."""

    id: int
    conversation_id: int

    role: Literal["user", "assistant", "tool"]

    content: str

    message_metadata: Optional[dict[str, Any]] = None

    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --------------------------------------------------
# CONVERSATION SCHEMAS
# --------------------------------------------------

class ChatConversationCreate(BaseModel):
    """Request body for creating a conversation."""

    title: Optional[str] = Field(
        default="New Chat",
        max_length=200,
    )

    project_id: Optional[int] = Field(
        default=None,
        gt=0,
    )


class ChatConversationUpdate(BaseModel):
    """Request body for renaming or pinning a conversation."""

    title: Optional[str] = Field(
        default=None,
        min_length=1,
        max_length=200,
    )

    is_pinned: Optional[bool] = None


class ChatConversationResponse(BaseModel):
    """Conversation information returned by the API."""

    id: int
    user_id: int
    project_id: Optional[int] = None

    title: str
    is_pinned: bool

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --------------------------------------------------
# CONVERSATION DETAIL SCHEMA
# --------------------------------------------------

class ChatConversationDetail(ChatConversationResponse):
    """Conversation with its complete message history."""

    messages: list[ChatMessageResponse] = Field(
        default_factory=list
    )


# --------------------------------------------------
# CHAT RESPONSE SCHEMA
# --------------------------------------------------

class ChatSendResponse(BaseModel):
    """Response after processing a user message."""

    conversation_id: int

    user_message: ChatMessageResponse

    assistant_message: ChatMessageResponse

    model: Optional[str] = None

    created_at: datetime


# --------------------------------------------------
# CONVERSATION LIST SCHEMA
# --------------------------------------------------

class ChatConversationListResponse(BaseModel):
    """Response containing the user's conversations."""

    conversations: list[ChatConversationResponse]

    total: int
