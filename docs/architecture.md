# Architecture Overview — Hyundai AI Automotive Assistant

## 1. System Architecture

```
+-----------------------------+        HTTPS / REST (JSON + Multipart)       +-----------------------------------+
|  Frontend (React + Vite)    | <------------------------------------------> |  Backend API (FastAPI)            |
|  - TypeScript & Tailwind    |                                              |  - JWT Auth (bcrypt + python-jose)|
|  - React Router & Context   |                                              |  - Document Ingestion Service     |
|  - Recharts & ReactMarkdown |                                              |  - RAG Orchestrator & Chat Service|
+-----------------------------+                                              +-----------------+-----------------+
                                                                                               |
                                             +-------------------------------------------------+---------------------------------+
                                             |                                                                                   |
                                             v                                                                                   v
                            +--------------------------------+                                                  +--------------------------------+
                            | PostgreSQL (SQLAlchemy+Alembic)|                                                  | Persistent Vector Store (FAISS)|
                            | - users                        |                                                  | - all-MiniLM-L6-v2 Embeddings  |
                            | - documents                    |                                                  | - Metadata: user_id, doc_id,   |
                            | - document_chunks              |                                                  |   vehicle_model, model_year,   |
                            | - chat_sessions                |                                                  |   page_number, vector_ref      |
                            | - chat_messages                |                                                  +----------------+---------------+
                            +--------------------------------+                                                                   |
                                                                                                                                 v
                                                                                                                +--------------------------------+
                                                                                                                | Groq LLM API (ChatGroq)        |
                                                                                                                | - Strict brochure grounding    |
                                                                                                                | - Structured comparison tables |
                                                                                                                | - Page & source citations      |
                                                                                                                +--------------------------------+
```

## 2. Document Ingestion Pipeline
1. **Validation & Deduplication**: Validates `.pdf` extension, `%PDF-` magic header, size limit (`MAX_UPLOAD_SIZE_MB`), and SHA-256 hash (`file_hash`) per user to prevent duplicate uploads.
2. **Storage**: Saves PDF safely under `backend/uploads/user_<id>/`.
3. **Text Extraction & Cleaning**: PyMuPDF (`fitz`) extracts text page-by-page (`page_number` 1-indexed) and normalizes whitespace while preserving specification tables.
4. **Vehicle Model & Year Detection**: Automatically identifies Hyundai vehicle models (e.g., Alcazar, Creta, i20, Aura, Venue, Verna, Exter, Tucson, IONIQ 5) and model year, flagging `model_uncertain` if ambiguous so the user can edit it in the UI.
5. **Chunking & Embeddings**: `RecursiveCharacterTextSplitter` splits pages into overlapping chunks (`CHUNK_SIZE=900`, `CHUNK_OVERLAP=180`), embeds them using HuggingFace `sentence-transformers/all-MiniLM-L6-v2`, persists vectors to `backend/vector_store/faiss_index`, and stores traceable `DocumentChunk` records in PostgreSQL.
6. **Deletion Integrity**: Deleting a document removes its file on disk, its PostgreSQL `documents` + `document_chunks` rows, and its exact `vector_reference` vectors from FAISS.

## 3. Question-Answering RAG Pipeline
1. **Query Analysis**: Detects referenced Hyundai vehicle models and classifies intent (`feature_specs`, `comparison`, `variant_comparison`, `recommendation`, `general`).
2. **Metadata-Filtered & Balanced Retrieval**: Filters strictly by `user_id`. For multi-vehicle comparisons (e.g., Alcazar vs Creta), runs balanced similarity searches per model so every compared vehicle is represented.
3. **Grounded Prompting**: Injects retrieved context blocks labeled with `[Source | Vehicle Model | Model Year | Page]` into Groq LLM with strict anti-hallucination rules and a 7-section consultant response format.
4. **Persistence**: Saves both user queries and assistant responses with structured `source_documents` JSON citations in PostgreSQL.
