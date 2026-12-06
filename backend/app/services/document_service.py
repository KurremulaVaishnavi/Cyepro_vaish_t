from pathlib import Path
import re
import uuid
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.document import Document, DocumentChunk
from app.rag.pdf_processor import (
    chunk_extracted_pages,
    compute_sha256,
    extract_pdf_pages,
    validate_pdf_bytes,
)
from app.rag.vector_store import vector_store_manager
from app.utils.hyundai_models import detect_vehicle_model


def _sanitize_filename(filename: str) -> str:
    base = Path(filename).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned[:180] or "brochure.pdf"


def process_document_ingestion(
    db: Session,
    document: Document,
    override_model: Optional[str] = None,
    override_year: Optional[str] = None,
) -> Document:
    """
    Run the full RAG ingestion pipeline on a saved PDF brochure:
    PyMuPDF extraction -> text cleaning -> model identification ->
    RecursiveCharacterTextSplitter chunking -> HuggingFace embeddings ->
    FAISS persistent vector storage -> DocumentChunk DB persistence.
    """
    document.processing_status = "Processing"
    document.error_message = None
    db.commit()
    db.refresh(document)

    try:
        file_path = Path(document.file_path)
        pages, total_pages = extract_pdf_pages(file_path)
        sample_text = "\n".join(p.text for p in pages[:3])
        detected_model, detected_year, is_uncertain = detect_vehicle_model(
            document.document_name, sample_text
        )

        if override_model and override_model.strip():
            document.vehicle_model = override_model.strip()
            document.model_uncertain = False
        else:
            document.vehicle_model = detected_model
            document.model_uncertain = is_uncertain

        if override_year and override_year.strip():
            document.model_year = override_year.strip()
        elif detected_year:
            document.model_year = detected_year

        chunks = chunk_extracted_pages(pages)

        # Clear old chunks if reprocessing
        old_chunks = (
            db.query(DocumentChunk)
            .filter(DocumentChunk.document_id == document.id)
            .all()
        )
        if old_chunks:
            old_vids = [c.vector_reference for c in old_chunks]
            vector_store_manager.delete_document_vectors(old_vids, document_id=document.id)
            db.query(DocumentChunk).filter(
                DocumentChunk.document_id == document.id
            ).delete()
            db.commit()

        texts: List[str] = []
        metadatas: List[dict] = []
        vector_ids: List[str] = []
        chunk_rows: List[DocumentChunk] = []

        for chunk in chunks:
            vec_ref = f"doc_{document.id}_chunk_{chunk.chunk_index}_{uuid.uuid4().hex[:8]}"
            texts.append(chunk.text)
            vector_ids.append(vec_ref)
            metadatas.append(
                {
                    "document_id": document.id,
                    "user_id": document.user_id,
                    "document_name": document.document_name,
                    "vehicle_model": document.vehicle_model,
                    "model_year": document.model_year or "Unspecified",
                    "page_number": chunk.page_number,
                    "chunk_index": chunk.chunk_index,
                    "vector_reference": vec_ref,
                }
            )
            chunk_rows.append(
                DocumentChunk(
                    document_id=document.id,
                    chunk_index=chunk.chunk_index,
                    page_number=chunk.page_number,
                    chunk_text=chunk.text,
                    vector_reference=vec_ref,
                )
            )

        vector_store_manager.add_document_chunks(
            texts=texts, metadatas=metadatas, ids=vector_ids
        )
        db.add_all(chunk_rows)

        document.page_count = total_pages
        document.chunk_count = len(chunk_rows)
        document.processing_status = "Completed"
        document.error_message = None
        db.commit()
        db.refresh(document)
        return document

    except Exception as exc:
        db.rollback()
        document = db.query(Document).filter(Document.id == document.id).first()
        if document is not None:
            document.processing_status = "Failed"
            document.error_message = str(exc)[:1000]
            db.commit()
            db.refresh(document)
        return document


def upload_and_ingest_brochure(
    db: Session,
    user_id: int,
    filename: str,
    file_bytes: bytes,
    vehicle_model: Optional[str] = None,
    model_year: Optional[str] = None,
) -> Document:
    """Validate, deduplicate by SHA-256, save, and ingest a Hyundai PDF brochure."""
    try:
        validate_pdf_bytes(file_bytes, filename)
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(err)
        ) from err

    file_hash = compute_sha256(file_bytes)
    existing = (
        db.query(Document)
        .filter(Document.user_id == user_id, Document.file_hash == file_hash)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate brochure detected: '{existing.document_name}' has already been uploaded.",
        )

    safe_name = _sanitize_filename(filename)
    user_dir = settings.upload_path / f"user_{user_id}"
    user_dir.mkdir(parents=True, exist_ok=True)
    disk_path = user_dir / f"{uuid.uuid4().hex[:12]}_{safe_name}"
    disk_path.write_bytes(file_bytes)

    doc = Document(
        user_id=user_id,
        document_name=Path(filename).name,
        vehicle_model=(vehicle_model.strip() if vehicle_model else "Detecting..."),
        model_year=(model_year.strip() if model_year else None),
        model_uncertain=False,
        file_path=str(disk_path),
        file_size=len(file_bytes),
        file_hash=file_hash,
        processing_status="Uploaded",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    return process_document_ingestion(
        db=db,
        document=doc,
        override_model=vehicle_model,
        override_year=model_year,
    )


def update_document_model(
    db: Session,
    document: Document,
    vehicle_model: str,
    model_year: Optional[str] = None,
) -> Document:
    """Update vehicle model / year in PostgreSQL and sync vector store metadata."""
    document.vehicle_model = vehicle_model.strip()
    if model_year is not None:
        document.model_year = model_year.strip() or None
    document.model_uncertain = False
    db.commit()
    db.refresh(document)

    vector_store_manager.update_document_metadata(
        document_id=document.id,
        vehicle_model=document.vehicle_model,
        model_year=document.model_year,
    )
    return document


def delete_document_and_vectors(db: Session, document: Document) -> None:
    """Delete vector embeddings, file on disk, and PostgreSQL document/chunk records."""
    chunks = (
        db.query(DocumentChunk)
        .filter(DocumentChunk.document_id == document.id)
        .all()
    )
    vector_ids = [c.vector_reference for c in chunks]
    vector_store_manager.delete_document_vectors(vector_ids, document_id=document.id)

    disk_path = Path(document.file_path)
    if disk_path.exists() and disk_path.is_file():
        try:
            disk_path.unlink()
        except OSError:
            pass

    db.delete(document)
    db.commit()
