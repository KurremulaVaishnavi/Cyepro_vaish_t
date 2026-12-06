import shutil
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastembed import TextEmbedding
from langchain_community.vectorstores import FAISS
from langchain_core.documents import Document as LCDocument
from langchain_core.embeddings import Embeddings

from app.core.config import settings


class FastEmbedHuggingFaceEmbeddings(Embeddings):
    """
    Lightweight ONNX-backed HuggingFace sentence-transformers/all-MiniLM-L6-v2 embeddings.
    Avoids PyTorch memory overhead so free-tier cloud containers (512 MB RAM) never OOM.
    """

    def __init__(self, model_name: str) -> None:
        self.model = TextEmbedding(model_name=model_name)

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        return [vec.tolist() for vec in self.model.embed(texts)]

    def embed_query(self, text: str) -> List[float]:
        return next(self.model.embed([text])).tolist()


class VectorStoreManager:
    """
    Persistent FAISS vector store manager using HuggingFace sentence-transformers (ONNX).
    Maintains document_id, user_id, vehicle_model, model_year, and page_number metadata.
    """

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._embeddings: Optional[Embeddings] = None
        self._store: Optional[FAISS] = None

    @property
    def index_dir(self) -> Path:
        return settings.vector_store_path / "faiss_index"

    def get_embeddings(self) -> Embeddings:
        with self._lock:
            if self._embeddings is None:
                self._embeddings = FastEmbedHuggingFaceEmbeddings(
                    model_name=settings.EMBEDDING_MODEL
                )
            return self._embeddings

    def _load_or_none(self) -> Optional[FAISS]:
        with self._lock:
            if self._store is not None:
                return self._store
            faiss_file = self.index_dir / "index.faiss"
            pkl_file = self.index_dir / "index.pkl"
            if faiss_file.exists() and pkl_file.exists():
                self._store = FAISS.load_local(
                    str(self.index_dir),
                    self.get_embeddings(),
                    allow_dangerous_deserialization=True,
                )
            return self._store

    def _persist(self) -> None:
        with self._lock:
            if self._store is not None:
                self.index_dir.mkdir(parents=True, exist_ok=True)
                self._store.save_local(str(self.index_dir))

    def add_document_chunks(
        self,
        texts: List[str],
        metadatas: List[Dict[str, Any]],
        ids: List[str],
    ) -> None:
        """Embed and persist document chunks with unique vector reference IDs."""
        if not texts:
            return
        with self._lock:
            docs = [
                LCDocument(page_content=txt, metadata=meta)
                for txt, meta in zip(texts, metadatas)
            ]
            store = self._load_or_none()
            if store is None:
                self._store = FAISS.from_documents(
                    docs,
                    self.get_embeddings(),
                    ids=ids,
                )
            else:
                self._store.add_documents(docs, ids=ids)
            self._persist()

    def delete_document_vectors(self, vector_ids: List[str], document_id: Optional[int] = None) -> None:
        """Delete all vectors belonging to a document and persist updated index."""
        with self._lock:
            store = self._load_or_none()
            if store is None:
                return

            ids_to_delete = list(vector_ids)
            if not ids_to_delete and document_id is not None:
                for vid, doc in list(store.docstore._dict.items()):
                    if doc.metadata.get("document_id") == document_id:
                        ids_to_delete.append(vid)

            if not ids_to_delete:
                return

            existing_ids = [vid for vid in ids_to_delete if vid in store.docstore._dict]
            if not existing_ids:
                return

            remaining = len(store.docstore._dict) - len(existing_ids)
            if remaining <= 0:
                self._store = None
                if self.index_dir.exists():
                    shutil.rmtree(self.index_dir, ignore_errors=True)
                return

            store.delete(existing_ids)
            self._persist()

    def update_document_metadata(
        self, document_id: int, vehicle_model: str, model_year: Optional[str]
    ) -> None:
        """Update vehicle_model and model_year metadata in-place for existing vectors."""
        with self._lock:
            store = self._load_or_none()
            if store is None:
                return
            changed = False
            for doc in store.docstore._dict.values():
                if doc.metadata.get("document_id") == document_id:
                    doc.metadata["vehicle_model"] = vehicle_model
                    doc.metadata["model_year"] = model_year or "Unspecified"
                    changed = True
            if changed:
                self._persist()

    def similarity_search(
        self,
        query: str,
        user_id: int,
        k: int = 8,
        vehicle_model: Optional[str] = None,
        document_id: Optional[int] = None,
    ) -> List[Tuple[LCDocument, float]]:
        """
        Perform similarity search filtered by user_id and optional vehicle_model/document_id.
        Returns list of (Document, distance_score) ordered by relevance.
        """
        with self._lock:
            store = self._load_or_none()
            if store is None or len(store.docstore._dict) == 0:
                return []

            def _filter(meta: Dict[str, Any]) -> bool:
                if meta.get("user_id") != user_id:
                    return False
                if document_id is not None and meta.get("document_id") != document_id:
                    return False
                if vehicle_model is not None:
                    doc_model = str(meta.get("vehicle_model", "")).lower()
                    target = vehicle_model.lower()
                    if target not in doc_model and doc_model not in target:
                        return False
                return True

            total_docs = len(store.docstore._dict)
            fetch_k = min(total_docs, max(k * 6, 40))

            results = store.similarity_search_with_score(
                query,
                k=k,
                filter=_filter,
                fetch_k=fetch_k,
            )
            return results

    def total_vectors_for_user(self, user_id: int) -> int:
        with self._lock:
            store = self._load_or_none()
            if store is None:
                return 0
            return sum(
                1
                for doc in store.docstore._dict.values()
                if doc.metadata.get("user_id") == user_id
            )

    def ensure_user_index_from_db(self, db: Any, user_id: int) -> None:
        """
        Rebuild FAISS vectors from PostgreSQL DocumentChunk rows if the local FAISS
        index was cleared (e.g., on ephemeral free-tier container restart).
        """
        if self.total_vectors_for_user(user_id) > 0:
            return
        from app.models.document import Document, DocumentChunk

        rows = (
            db.query(DocumentChunk, Document)
            .join(Document, DocumentChunk.document_id == Document.id)
            .filter(
                Document.user_id == user_id,
                Document.processing_status == "Completed",
            )
            .order_by(Document.id.asc(), DocumentChunk.chunk_index.asc())
            .all()
        )
        if not rows:
            return

        texts: List[str] = []
        metadatas: List[Dict[str, Any]] = []
        ids: List[str] = []
        for chunk, doc in rows:
            texts.append(chunk.chunk_text)
            ids.append(chunk.vector_reference)
            metadatas.append(
                {
                    "document_id": doc.id,
                    "user_id": doc.user_id,
                    "document_name": doc.document_name,
                    "vehicle_model": doc.vehicle_model,
                    "model_year": doc.model_year or "Unspecified",
                    "page_number": chunk.page_number,
                    "chunk_index": chunk.chunk_index,
                    "vector_reference": chunk.vector_reference,
                }
            )
        self.add_document_chunks(texts=texts, metadatas=metadatas, ids=ids)


vector_store_manager = VectorStoreManager()
