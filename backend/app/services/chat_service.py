
from datetime import datetime

from sqlalchemy.orm import Session

from app.models import (
    ChatConversation,
    ChatMessage,
    Project,
)


# --------------------------------------------------
# CREATE CONVERSATION
# --------------------------------------------------

def create_conversation(
    db: Session,
    user_id: int,
    title: str = "New Chat",
    project_id: int | None = None,
):
    """
    Create a new conversation for an authenticated user.

    If a project_id is supplied, verify that the project
    belongs to the same user.
    """

    if project_id is not None:
        project = (
            db.query(Project)
            .filter(
                Project.id == project_id,
                Project.user_id == user_id,
            )
            .first()
        )

        if not project:
            return None

    conversation = ChatConversation(
        user_id=user_id,
        project_id=project_id,
        title=title or "New Chat",
        is_pinned=False,
    )

    try:
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

        return conversation

    except Exception:
        db.rollback()
        raise


# --------------------------------------------------
# GET USER CONVERSATIONS
# --------------------------------------------------

def get_user_conversations(
    db: Session,
    user_id: int,
):
    """
    Retrieve all conversations belonging to a user.

    Pinned conversations appear first.
    Most recently updated conversations appear next.
    """

    return (
        db.query(ChatConversation)
        .filter(
            ChatConversation.user_id == user_id
        )
        .order_by(
            ChatConversation.is_pinned.desc(),
            ChatConversation.updated_at.desc(),
        )
        .all()
    )


# --------------------------------------------------
# GET SINGLE CONVERSATION
# --------------------------------------------------

def get_conversation(
    db: Session,
    conversation_id: int,
    user_id: int,
):
    """
    Retrieve a conversation only if it belongs
    to the authenticated user.
    """

    return (
        db.query(ChatConversation)
        .filter(
            ChatConversation.id == conversation_id,
            ChatConversation.user_id == user_id,
        )
        .first()
    )


# --------------------------------------------------
# GET CONVERSATION MESSAGES
# --------------------------------------------------

def get_conversation_messages(
    db: Session,
    conversation_id: int,
):
    """
    Retrieve messages in chronological order.

    The caller must first verify conversation ownership.
    """

    return (
        db.query(ChatMessage)
        .filter(
            ChatMessage.conversation_id == conversation_id
        )
        .order_by(
            ChatMessage.created_at.asc(),
            ChatMessage.id.asc(),
        )
        .all()
    )


# --------------------------------------------------
# UPDATE CONVERSATION
# --------------------------------------------------

def update_conversation(
    db: Session,
    conversation_id: int,
    user_id: int,
    updates: dict,
):
    """
    Update conversation title or pinned status.

    Only the conversation owner can update it.
    """

    conversation = get_conversation(
        db,
        conversation_id,
        user_id,
    )

    if not conversation:
        return None

    # Only allow these fields to be updated.
    allowed_fields = {
        "title",
        "is_pinned",
    }

    for field, value in updates.items():

        if field not in allowed_fields:
            continue

        if value is not None:
            setattr(conversation, field, value)

    conversation.updated_at = datetime.utcnow()

    try:
        db.commit()
        db.refresh(conversation)

        return conversation

    except Exception:
        db.rollback()
        raise


# --------------------------------------------------
# DELETE CONVERSATION
# --------------------------------------------------

def delete_conversation(
    db: Session,
    conversation_id: int,
    user_id: int,
):
    """
    Delete a conversation and its messages.

    This does not delete projects, inspections,
    incidents, or other project records.
    """

    conversation = get_conversation(
        db,
        conversation_id,
        user_id,
    )

    if not conversation:
        return False

    try:
        # Explicitly delete messages first.
        # This also works when SQLite foreign-key
        # cascade enforcement is not enabled.
        db.query(ChatMessage).filter(
            ChatMessage.conversation_id == conversation_id
        ).delete(synchronize_session=False)

        db.delete(conversation)

        db.commit()

        return True

    except Exception:
        db.rollback()
        raise


# --------------------------------------------------
# SAVE MESSAGE
# --------------------------------------------------

def save_message(
    db: Session,
    conversation_id: int,
    user_id: int,
    role: str,
    content: str,
    message_metadata: dict | None = None,
):
    """
    Save a message to an existing conversation.

    The conversation must belong to the authenticated user.
    """

    conversation = get_conversation(
        db,
        conversation_id,
        user_id,
    )

    if not conversation:
        return None

    allowed_roles = {
        "user",
        "assistant",
        "tool",
    }

    if role not in allowed_roles:
        raise ValueError("Invalid chat message role.")

    if not content or not content.strip():
        raise ValueError("Message content cannot be empty.")

    message = ChatMessage(
        conversation_id=conversation_id,
        role=role,
        content=content.strip(),
        message_metadata=message_metadata,
    )

    try:
        db.add(message)

        # Update conversation activity.
        conversation.updated_at = datetime.utcnow()

        db.commit()
        db.refresh(message)

        return message

    except Exception:
        db.rollback()
        raise


# --------------------------------------------------
# GET CONVERSATION MESSAGE COUNT
# --------------------------------------------------

def get_message_count(
    db: Session,
    conversation_id: int,
):
    """
    Return the total number of messages in a conversation.
    """

    return (
        db.query(ChatMessage)
        .filter(
            ChatMessage.conversation_id == conversation_id
        )
        .count()
    )
