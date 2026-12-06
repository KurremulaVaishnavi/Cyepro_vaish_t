from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.document import Document, DocumentChunk
from app.models.user import User
from app.schemas.document import (
    DocumentDetailResponse,
    DocumentResponse,
    DocumentUpdateRequest,
)
from app.services.document_service import (
    delete_document_and_vectors,
    process_document_ingestion,
    update_document_model,
    upload_and_ingest_brochure,
)

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload and index a Hyundai PDF brochure",
)
async def upload_document(
    file: UploadFile = File(...),
    vehicle_model: Optional[str] = Form(None),
    model_year: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DocumentResponse:
    file_bytes = await file.read()
    doc = upload_and_ingest_brochure(
        db=db,
        user_id=current_user.id,
        filename=file.filename or "brochure.pdf",
        file_bytes=file_bytes,
        vehicle_model=vehicle_model,
        model_year=model_year,
    )
    return DocumentResponse.model_validate(doc)


@router.get(
    "",
    response_model=List[DocumentResponse],
    summary="List all uploaded Hyundai brochures for the current user",
)
def list_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[DocumentResponse]:
    docs = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.upload_date.desc())
        .all()
    )
    return [DocumentResponse.model_validate(d) for d in docs]


@router.get(
    "/{document_id}",
    response_model=DocumentDetailResponse,
    summary="Get document details and extracted chunks",
)
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DocumentDetailResponse:
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Document not found."
        )

    chunks = (
        db.query(DocumentChunk)
        .filter(DocumentChunk.document_id == doc.id)
        .order_by(DocumentChunk.chunk_index.asc())
        .limit(50)
        .all()
    )
    payload = DocumentResponse.model_validate(doc).model_dump()
    payload["chunks"] = chunks
    return DocumentDetailResponse(**payload)


@router.patch(
    "/{document_id}",
    response_model=DocumentResponse,
    summary="Update or correct the Hyundai vehicle model and year for a brochure",
)
def update_document(
    document_id: int,
    payload: DocumentUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DocumentResponse:
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Document not found."
        )

    updated = update_document_model(
        db=db,
        document=doc,
        vehicle_model=payload.vehicle_model,
        model_year=payload.model_year,
    )
    return DocumentResponse.model_validate(updated)


@router.post(
    "/{document_id}/reprocess",
    response_model=DocumentResponse,
    summary="Re-run text extraction and vector indexing for a document",
)
def reprocess_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DocumentResponse:
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Document not found."
        )

    override_model = None if doc.model_uncertain else doc.vehicle_model
    updated = process_document_ingestion(
        db=db,
        document=doc,
        override_model=override_model,
        override_year=doc.model_year,
    )
    return DocumentResponse.model_validate(updated)


@router.delete(
    "/{document_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete a document and remove its associated vector chunks",
)
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Document not found."
        )

    delete_document_and_vectors(db=db, document=doc)
    return {"message": "Document and associated vector embeddings deleted successfully."}
