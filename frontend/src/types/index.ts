export interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface DocumentChunk {
  id: number;
  chunk_index: number;
  page_number: number;
  chunk_text: string;
  vector_reference: string;
}

export interface BrochureDocument {
  id: number;
  user_id: number;
  document_name: string;
  vehicle_model: string;
  model_year: string | null;
  model_uncertain: boolean;
  file_size: number;
  file_hash: string;
  page_count: number;
  chunk_count: number;
  upload_date: string;
  processing_status: "Uploaded" | "Processing" | "Completed" | "Failed";
  error_message: string | null;
}

export interface BrochureDocumentDetail extends BrochureDocument {
  chunks: DocumentChunk[];
}

export interface SourceCitation {
  document_id: number;
  document_name: string;
  vehicle_model: string;
  model_year?: string | null;
  page_number: number;
  snippet: string;
  score?: number | null;
}

export interface ChatMessage {
  id: number;
  session_id: number;
  role: "user" | "assistant";
  content: string;
  source_documents: SourceCitation[] | null;
  created_at: string;
}

export interface ChatSession {
  id: number;
  user_id: number;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface ChatSessionDetail extends ChatSession {
  messages: ChatMessage[];
}

export interface ChatAskResponse {
  session_id: number;
  session_title: string;
  user_message: ChatMessage;
  assistant_message: ChatMessage;
  sources: SourceCitation[];
  detected_models: string[];
  intent: string;
}

export interface DashboardStats {
  total_brochures: number;
  completed_documents: number;
  failed_documents: number;
  processing_documents: number;
  total_conversations: number;
  total_messages: number;
  total_chunks_indexed: number;
  recent_brochures: BrochureDocument[];
  model_distribution: { vehicle_model: string; count: number }[];
  status_distribution: { status: string; count: number }[];
}

export interface SystemStatus {
  groq_configured: boolean;
  groq_model: string;
  embedding_model: string;
  vector_store: string;
  database_backend: string;
  smtp_enabled: boolean;
  max_upload_size_mb: number;
}
