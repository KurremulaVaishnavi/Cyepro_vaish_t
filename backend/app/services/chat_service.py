from datetime import datetime, timezone
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.chat import ChatMessage, ChatSession
from app.models.document import Document
from app.rag.llm_chain import (
    GroqConfigError,
    generate_rag_response,
    retrieve_relevant_context,
)
from app.rag.vector_store import vector_store_manager
from app.schemas.chat import ChatAskResponse, ChatMessageResponse, SourceCitation
from app.utils.hyundai_models import classify_query_intent, detect_models_in_query


def _derive_session_title(question: str) -> str:
    cleaned = " ".join(question.strip().split())
    if len(cleaned) <= 58:
        return cleaned
    return cleaned[:55].rstrip() + "..."


def ask_hyundai_assistant(
    db: Session,
    user_id: int,
    question: str,
    session_id: Optional[int] = None,
    top_k: Optional[int] = None,
    vehicle_model_filter: Optional[str] = None,
) -> ChatAskResponse:
    """
    Execute the full RAG question-answering pipeline and persist chat history.
    """
    if session_id is not None:
        session = (
            db.query(ChatSession)
            .filter(ChatSession.id == session_id, ChatSession.user_id == user_id)
            .first()
        )
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Chat session not found.",
            )
    else:
        session = ChatSession(
            user_id=user_id,
            title=_derive_session_title(question),
        )
        db.add(session)
        db.commit()
        db.refresh(session)

    # Load prior conversation turns for context resolution
    prior_messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session.id)
        .order_by(ChatMessage.created_at.asc())
        .all()
    )
    history_payload = [
        {"role": msg.role, "content": msg.content} for msg in prior_messages[-8:]
    ]

    # Check user's completed brochures
    completed_docs: List[Document] = (
        db.query(Document)
        .filter(Document.user_id == user_id, Document.processing_status == "Completed")
        .all()
    )
    available_models = sorted({d.vehicle_model for d in completed_docs if d.vehicle_model})

    detected_models = detect_models_in_query(question)
    # If follow-up question has no model name, inspect last user/assistant message for continuity
    if not detected_models and history_payload:
        recent_text = " ".join(m["content"] for m in history_payload[-2:])
        detected_models = detect_models_in_query(recent_text)

    intent = classify_query_intent(question, detected_models)

    if not completed_docs:
        answer_text = (
            "No processed Hyundai PDF brochures are available in your knowledge base yet. "
            "Please go to **2. Document Management**, upload your official Hyundai vehicle brochure(s) "
            "(e.g., Alcazar, Creta, i20, or Aura), and ask your question again."
        )
        citations: List[SourceCitation] = []
    else:
        vector_store_manager.ensure_user_index_from_db(db=db, user_id=user_id)
        k_val = top_k or settings.RAG_TOP_K
        retrieved, missing_models = retrieve_relevant_context(
            vector_manager=vector_store_manager,
            query=question,
            user_id=user_id,
            top_k=k_val,
            detected_models=detected_models,
            vehicle_model_filter=vehicle_model_filter,
            available_models=available_models,
        )

        try:
            answer_text, citations = generate_rag_response(
                question=question,
                retrieved=retrieved,
                intent=intent,
                detected_models=detected_models,
                missing_models=missing_models,
                chat_history=history_payload,
            )
        except GroqConfigError as cfg_err:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(cfg_err),
            ) from cfg_err
        except Exception as llm_err:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Groq LLM request failed: {str(llm_err)}",
            ) from llm_err

    # Persist user message and assistant message
    user_msg = ChatMessage(
        session_id=session.id,
        role="user",
        content=question.strip(),
        source_documents=None,
    )
    assistant_msg = ChatMessage(
        session_id=session.id,
        role="assistant",
        content=answer_text,
        source_documents=[c.model_dump() for c in citations],
    )
    db.add(user_msg)
    db.add(assistant_msg)

    if session.title == "New Conversation":
        session.title = _derive_session_title(question)
    session.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)
    db.refresh(session)

    return ChatAskResponse(
        session_id=session.id,
        session_title=session.title,
        user_message=ChatMessageResponse.model_validate(user_msg),
        assistant_message=ChatMessageResponse.model_validate(assistant_msg),
        sources=citations,
        detected_models=detected_models,
        intent=intent,
    )
