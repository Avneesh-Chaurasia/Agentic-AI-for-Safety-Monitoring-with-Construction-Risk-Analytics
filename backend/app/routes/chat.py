import json
from fastapi.responses import StreamingResponse
from app.services.gemini_service import stream_gemini_response

from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.routes.auth import get_current_user
from app.schemas.chat import (
    ChatConversationCreate,
    ChatConversationUpdate,
    ChatConversationResponse,
    ChatConversationDetail,
    ChatConversationListResponse,
    ChatMessageCreate,
    ChatSendResponse,
)

from app.services import chat_service
from app.services.chat_context_service import build_chat_context

from app.services.gemini_service import (
    generate_gemini_response,
    GeminiConfigurationError,
    GeminiServiceError,
    GEMINI_MODEL,
)

router = APIRouter(
    prefix="/chat",
    tags=["AI Chat"],
)

# --------------------------------------------------
# CREATE CONVERSATION
# --------------------------------------------------

@router.post(
    "/conversations",
    response_model=ChatConversationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_chat_conversation(
    data: ChatConversationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = chat_service.create_conversation(
        db=db,
        user_id=current_user.id,
        title=data.title or "New Chat",
        project_id=data.project_id,
    )

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Project not found or you do not have access to it.",
        )

    return conversation


# --------------------------------------------------
# GET ALL USER CONVERSATIONS
# --------------------------------------------------

@router.get(
    "/conversations",
    response_model=ChatConversationListResponse,
)
def list_chat_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversations = chat_service.get_user_conversations(
        db=db,
        user_id=current_user.id,
    )

    return {
        "conversations": conversations,
        "total": len(conversations),
    }


# --------------------------------------------------
# GET CONVERSATION WITH MESSAGE HISTORY
# --------------------------------------------------

@router.get(
    "/conversations/{conversation_id}",
    response_model=ChatConversationDetail,
)
def get_chat_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = chat_service.get_conversation(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
    )

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found.",
        )

    messages = chat_service.get_conversation_messages(
        db=db,
        conversation_id=conversation_id,
    )

    conversation_data = ChatConversationResponse.model_validate(
        conversation
    )

    return ChatConversationDetail(
        **conversation_data.model_dump(),
        messages=messages,
    )


# --------------------------------------------------
# RENAME / PIN / UNPIN CONVERSATION
# --------------------------------------------------

@router.patch(
    "/conversations/{conversation_id}",
    response_model=ChatConversationResponse,
)
def update_chat_conversation(
    conversation_id: int,
    data: ChatConversationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updates = data.model_dump(exclude_unset=True)

    if "title" in updates:
        if updates["title"] is None or not updates["title"].strip():
            raise HTTPException(
                status_code=400,
                detail="Conversation title cannot be empty.",
            )

        updates["title"] = updates["title"].strip()

    conversation = chat_service.update_conversation(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
        updates=updates,
    )

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found.",
        )

    return conversation


# --------------------------------------------------
# DELETE CONVERSATION
# --------------------------------------------------

@router.delete(
    "/conversations/{conversation_id}",
)
def delete_chat_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = chat_service.delete_conversation(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
    )

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found.",
        )

    return {
        "message": "Conversation deleted successfully.",
        "conversation_id": conversation_id,
    }


# --------------------------------------------------
# SEND MESSAGE
# --------------------------------------------------
@router.post(
    "/conversations/{conversation_id}/messages",
    response_model=ChatSendResponse,
)
def send_chat_message(
    conversation_id: int,
    data: ChatMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. Verify conversation ownership first.
    conversation = chat_service.get_conversation(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
    )

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found.",
        )

    # 2. Retrieve only this user's authorized workspace data.
    try:
        workspace_context = build_chat_context(
            db=db,
            user_id=current_user.id,
            project_id=conversation.project_id,
        )

    except ValueError:
        raise HTTPException(
            status_code=404,
            detail="Project not found or access denied.",
        )

    except Exception as exc:
        print(f"Chat context error: {type(exc).__name__}")

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve workspace information.",
        ) from exc

    # 3. Retrieve recent history before saving the new message.
    previous_messages = chat_service.get_conversation_messages(
        db=db,
        conversation_id=conversation_id,
    )

    history = [
        {
            "role": msg.role,
            "content": msg.content,
        }
        for msg in previous_messages[-12:]
        if msg.role in ("user", "assistant")
    ]

    # 4. Save the user's message.
    user_message = chat_service.save_message(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
        role="user",
        content=data.content,
    )

    if user_message is None:
        raise HTTPException(
            status_code=500,
            detail="Unable to save your message.",
        )

    # 5. Generate response using workspace context and history.
    try:
        assistant_content = generate_gemini_response(
            message=data.content,
            context=workspace_context,
            history=history,
        )

    except GeminiConfigurationError as exc:
        raise HTTPException(
            status_code=503,
            detail=str(exc),
        ) from exc

    except GeminiServiceError as exc:
        raise HTTPException(
            status_code=502,
            detail=str(exc),
        ) from exc

    # 6. Persist the assistant response.
    assistant_message = chat_service.save_message(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
        role="assistant",
        content=assistant_content,
        message_metadata={
            "source": "gemini",
            "ai_generated": True,
            "model": GEMINI_MODEL,
            "workspace_context_used": True,
        },
    )

    if assistant_message is None:
        raise HTTPException(
            status_code=500,
            detail=(
                "Your message was saved, but the response "
                "could not be stored."
            ),
        )

    return ChatSendResponse(
        conversation_id=conversation_id,
        user_message=user_message,
        assistant_message=assistant_message,
        model=GEMINI_MODEL,
        created_at=datetime.utcnow(),
    )

# --------------------------------------------------
# STREAM CHAT MESSAGE
# --------------------------------------------------
@router.post(
    "/conversations/{conversation_id}/messages/stream"
)
def stream_chat_message(
    conversation_id: int,
    data: ChatMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # 1. Verify conversation ownership.
    conversation = chat_service.get_conversation(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
    )

    if conversation is None:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found.",
        )

    # 2. Retrieve authorized workspace context.
    try:
        workspace_context = build_chat_context(
            db=db,
            user_id=current_user.id,
            project_id=conversation.project_id,
        )

    except ValueError:
        raise HTTPException(
            status_code=404,
            detail="Project not found or access denied.",
        )

    except Exception as exc:
        print(f"Chat context error: {type(exc).__name__}")

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve workspace information.",
        ) from exc

    # 3. Retrieve previous conversation history.
    previous_messages = chat_service.get_conversation_messages(
        db=db,
        conversation_id=conversation_id,
    )

    history = [
        {
            "role": msg.role,
            "content": msg.content,
        }
        for msg in previous_messages[-12:]
        if msg.role in ("user", "assistant")
    ]

    # 4. Save user message before streaming.
    user_message = chat_service.save_message(
        db=db,
        conversation_id=conversation_id,
        user_id=current_user.id,
        role="user",
        content=data.content,
    )

    if user_message is None:
        raise HTTPException(
            status_code=500,
            detail="Unable to save your message.",
        )

    # 5. Stream response progressively.
    def generate_events():
        assistant_parts = []
        try:
            # Tell frontend the user message was saved.
            yield (
                "event: start\n"
                + "data: "
                + json.dumps({
                    "conversation_id": conversation_id,
                    "user_message_id": user_message.id,
                })
                + "\n\n"
            )

            for chunk in stream_gemini_response(
                message=data.content,
                context=workspace_context,
                history=history,
            ):
                assistant_parts.append(chunk)
                yield (
                    "event: chunk\n"
                    + "data: "
                    + json.dumps({
                        "text": chunk,
                    }, ensure_ascii=False)
                    + "\n\n"
                )

            # 6. Save complete assistant response.
            assistant_content = "".join(assistant_parts).strip()
            if not assistant_content:
                raise GeminiServiceError(
                    "Gemini returned an empty response."
                )

            assistant_message = chat_service.save_message(
                db=db,
                conversation_id=conversation_id,
                user_id=current_user.id,
                role="assistant",
                content=assistant_content,
                message_metadata={
                    "source": "gemini",
                    "ai_generated": True,
                    "model": GEMINI_MODEL,
                    "workspace_context_used": True,
                    "streaming": True,
                },
            )

            if assistant_message is None:
                raise GeminiServiceError(
                    "Unable to save the assistant response."
                )

            # 7. Notify frontend that generation is complete.
            yield (
                "event: complete\n"
                + "data: "
                + json.dumps({
                    "conversation_id": conversation_id,
                    "assistant_message_id": assistant_message.id,
                    "content": assistant_message.content,
                    "model": GEMINI_MODEL,
                }, ensure_ascii=False)
                + "\n\n"
            )

        except Exception as exc:
            print(
                "Chat streaming error:",
                type(exc).__name__,
                str(exc),
            )

            yield (
                "event: error\n"
                + "data: "
                + json.dumps({
                    "message": (
                        str(exc)
                        if isinstance(
                            exc,
                            (
                                GeminiServiceError,
                                GeminiConfigurationError,
                            ),
                        )
                        else (
                            "Gemini could not generate a response. "
                            "Please try again."
                        )
                    )
                }, ensure_ascii=False)
                + "\n\n"
            )

    return StreamingResponse(
        generate_events(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
