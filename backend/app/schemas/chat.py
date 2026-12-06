from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SourceCitation(BaseModel):
    document_id: int
    document_name: str
    vehicle_model: str
    model_year: Optional[str] = None
    page_number: int
    snippet: str
    score: Optional[float] = None


class ChatAskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=4000)
    session_id: Optional[int] = None
    top_k: Optional[int] = Field(None, ge=1, le=20)
    vehicle_model_filter: Optional[str] = None


class ChatSessionCreateRequest(BaseModel):
    title: Optional[str] = Field("New Conversation", min_length=1, max_length=255)


class ChatSessionUpdateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)


class ChatMessageResponse(BaseModel):
    id: int
    session_id: int
    role: str
    content: str
    source_documents: Optional[List[Dict[str, Any]]] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatSessionResponse(BaseModel):
    id: int
    user_id: int
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0

    model_config = {"from_attributes": True}


class ChatSessionDetailResponse(ChatSessionResponse):
    messages: List[ChatMessageResponse] = []


class ChatAskResponse(BaseModel):
    session_id: int
    session_title: str
    user_message: ChatMessageResponse
    assistant_message: ChatMessageResponse
    sources: List[SourceCitation] = []
    detected_models: List[str] = []
    intent: str = "general"
