from typing import List
from pydantic import BaseModel

from app.schemas.document import DocumentResponse


class ModelDistributionItem(BaseModel):
    vehicle_model: str
    count: int


class StatusDistributionItem(BaseModel):
    status: str
    count: int


class DashboardStatsResponse(BaseModel):
    total_brochures: int
    completed_documents: int
    failed_documents: int
    processing_documents: int
    total_conversations: int
    total_messages: int
    total_chunks_indexed: int
    recent_brochures: List[DocumentResponse]
    model_distribution: List[ModelDistributionItem]
    status_distribution: List[StatusDistributionItem]
