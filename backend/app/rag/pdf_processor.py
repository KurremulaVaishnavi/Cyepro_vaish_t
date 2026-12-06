import hashlib
import re
from dataclasses import dataclass
from pathlib import Path
from typing import List, Tuple

import pymupdf
from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.core.config import settings


@dataclass
class ExtractedPage:
    page_number: int
    text: str


@dataclass
class TextChunk:
    chunk_index: int
    page_number: int
    text: str


def compute_sha256(data: bytes) -> str:
    """Compute SHA-256 hex digest for duplicate upload prevention."""
    return hashlib.sha256(data).hexdigest()


def validate_pdf_bytes(data: bytes, filename: str) -> None:
    """Validate PDF extension, non-empty content, size limit, and PDF magic header."""
    if not filename.lower().endswith(".pdf"):
        raise ValueError("Only PDF (.pdf) files are allowed.")
    if not data:
        raise ValueError("Uploaded file is empty.")
    if len(data) > settings.max_upload_size_bytes:
        raise ValueError(
            f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB."
        )
    if not data[:8].lstrip().startswith(b"%PDF-"):
        raise ValueError("Invalid PDF file signature. Please upload a valid PDF brochure.")


def clean_extracted_text(raw_text: str) -> str:
    """Clean extracted PDF text while preserving table rows and line breaks."""
    if not raw_text:
        return ""
    # Remove null bytes and control characters except newline/tab
    text = raw_text.replace("\x00", " ")
    text = re.sub(r"[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", text)
    # Normalize Windows/Mac line endings
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    # Collapse excessive horizontal whitespace
    text = re.sub(r"[ \t]+", " ", text)
    # Collapse 3+ consecutive blank lines into 2
    text = re.sub(r"\n{3,}", "\n\n", text)
    # Strip trailing spaces on each line
    lines = [line.strip() for line in text.split("\n")]
    return "\n".join(lines).strip()


def extract_pdf_pages(file_path: Path) -> Tuple[List[ExtractedPage], int]:
    """
    Extract cleaned text page-by-page from a PDF brochure using PyMuPDF.
    Returns (list of ExtractedPage with text, total_page_count).
    """
    pages: List[ExtractedPage] = []
    with pymupdf.open(str(file_path)) as doc:
        total_pages = len(doc)
        if total_pages == 0:
            raise ValueError("PDF contains zero pages.")
        for idx, page in enumerate(doc, start=1):
            raw_text = page.get_text("text") or ""
            cleaned = clean_extracted_text(raw_text)
            if cleaned:
                pages.append(ExtractedPage(page_number=idx, text=cleaned))

    if not pages:
        raise ValueError(
            "No extractable text found in PDF. The file may be scanned images without OCR text."
        )
    return pages, total_pages


def chunk_extracted_pages(
    pages: List[ExtractedPage],
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
) -> List[TextChunk]:
    """Split extracted brochure pages into overlapping semantic chunks preserving page numbers."""
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size or settings.CHUNK_SIZE,
        chunk_overlap=chunk_overlap or settings.CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", " | ", " ", ""],
    )

    chunks: List[TextChunk] = []
    global_idx = 0
    for page in pages:
        split_texts = splitter.split_text(page.text)
        for txt in split_texts:
            cleaned_chunk = txt.strip()
            if len(cleaned_chunk) < 20:
                continue
            chunks.append(
                TextChunk(
                    chunk_index=global_idx,
                    page_number=page.page_number,
                    text=cleaned_chunk,
                )
            )
            global_idx += 1

    if not chunks:
        raise ValueError("Extracted PDF text produced no usable text chunks.")
    return chunks
