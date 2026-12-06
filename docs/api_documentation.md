# API Documentation — Hyundai AI Automotive Assistant

Base URL: `/api` (Swagger UI available at `http://localhost:8000/docs`).
All endpoints except `/health` and `/api/auth/*` public routes require `Authorization: Bearer <jwt_token>`.

## Authentication
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register user (`name`, `email`, `password`) and return JWT + user |
| POST | `/api/auth/login` | Authenticate user (`email`, `password`) and return JWT + user |
| GET | `/api/auth/me` | Return current authenticated user |
| PUT | `/api/auth/me` | Update current user's name |
| POST | `/api/auth/change-password` | Change password (`current_password`, `new_password`) |
| POST | `/api/auth/forgot-password` | Generate password reset token (sends email if SMTP enabled) |
| POST | `/api/auth/reset-password` | Reset password with valid token |
| GET | `/api/auth/system-status` | Inspect Groq, embedding, vector store, and DB backend status |

## Document Management
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/documents/upload` | Multipart PDF upload (`file`, optional `vehicle_model`, `model_year`). Validates PDF, checks SHA-256 duplicate, extracts text via PyMuPDF, embeds & indexes in FAISS. |
| GET | `/api/documents` | List current user's uploaded brochures |
| GET | `/api/documents/{id}` | Get brochure metadata and up to 50 indexed chunks |
| PATCH | `/api/documents/{id}` | Update `vehicle_model` and `model_year` (syncs vector store metadata) |
| POST | `/api/documents/{id}/reprocess` | Re-run PyMuPDF extraction and FAISS indexing |
| DELETE | `/api/documents/{id}` | Delete brochure file, PostgreSQL chunks/record, and FAISS vectors |

## AI Assistant & Chat History
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/chat/ask` | Ask a question (`question`, optional `session_id`, `top_k`, `vehicle_model_filter`). Runs RAG retrieval + Groq LLM and saves user/assistant messages. |
| GET | `/api/chat/sessions` | List user's chat sessions with message counts |
| POST | `/api/chat/sessions` | Create a new chat session |
| GET | `/api/chat/sessions/{id}` | Get session details and full message history |
| PATCH | `/api/chat/sessions/{id}` | Rename a chat session |
| DELETE | `/api/chat/sessions/{id}/messages` | Clear all messages in a session |
| DELETE | `/api/chat/sessions/{id}` | Delete a chat session and its messages |

## Dashboard
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/dashboard/stats` | Returns brochure counts, failed count, conversation count, chunk count, recent brochures, and model/status distributions |
