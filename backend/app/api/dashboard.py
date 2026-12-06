from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.chat import ChatMessage, ChatSession
from app.models.document import Document
from app.models.user import User
from app.schemas.dashboard import (
    DashboardStatsResponse,
    ModelDistributionItem,
    StatusDistributionItem,
)
from app.schemas.document import DocumentResponse

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get(
    "/stats",
    response_model=DashboardStatsResponse,
    summary="Get dashboard metrics, recent brochures, and analytics distributions",
)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardStatsResponse:
    docs = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.upload_date.desc())
        .all()
    )

    total_brochures = len(docs)
    completed = sum(1 for d in docs if d.processing_status == "Completed")
    failed = sum(1 for d in docs if d.processing_status == "Failed")
    processing = sum(1 for d in docs if d.processing_status in ("Uploaded", "Processing"))
    total_chunks = sum(d.chunk_count or 0 for d in docs)

    total_conversations = (
        db.query(func.count(ChatSession.id))
        .filter(ChatSession.user_id == current_user.id)
        .scalar()
        or 0
    )

    total_messages = (
        db.query(func.count(ChatMessage.id))
        .join(ChatSession, ChatMessage.session_id == ChatSession.id)
        .filter(ChatSession.user_id == current_user.id)
        .scalar()
        or 0
    )

    model_counts = Counter(d.vehicle_model for d in docs)
    status_counts = Counter(d.processing_status for d in docs)

    return DashboardStatsResponse(
        total_brochures=total_brochures,
        completed_documents=completed,
        failed_documents=failed,
        processing_documents=processing,
        total_conversations=total_conversations,
        total_messages=total_messages,
        total_chunks_indexed=total_chunks,
        recent_brochures=[DocumentResponse.model_validate(d) for d in docs[:5]],
        model_distribution=[
            ModelDistributionItem(vehicle_model=model, count=cnt)
            for model, cnt in model_counts.most_common(8)
        ],
        status_distribution=[
            StatusDistributionItem(status=st, count=cnt)
            for st, cnt in status_counts.items()
        ],
    )
