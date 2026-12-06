from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class DocumentChunkResponse(BaseModel):
    id: int
    chunk_index: int
    page_number: int
    chunk_text: str
    vector_reference: str

    model_config = {"from_attributes": True}


class DocumentResponse(BaseModel):
    id: int
    user_id: int
    document_name: str
    vehicle_model: str
    model_year: Optional[str] = None
    model_uncertain: bool = False
    file_size: int
    file_hash: str
    page_count: int
    chunk_count: int
    upload_date: datetime
    processing_status: str
    error_message: Optional[str] = None

    model_config = {"from_attributes": True}


class DocumentDetailResponse(DocumentResponse):
    chunks: List[DocumentChunkResponse] = []


class DocumentUpdateRequest(BaseModel):
    vehicle_model: str = Field(..., min_length=2, max_length=120)
    model_year: Optional[str] = Field(None, max_length=20)
