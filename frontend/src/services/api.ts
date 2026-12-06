import axios from "axios";
import type {
  AuthResponse,
  BrochureDocument,
  BrochureDocumentDetail,
  ChatAskResponse,
  ChatSession,
  ChatSessionDetail,
  DashboardStats,
  SystemStatus,
  User,
} from "../types";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "/api";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("hyundai_ai_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (
        !path.startsWith("/login") &&
        !path.startsWith("/register") &&
        !path.startsWith("/forgot-password")
      ) {
        localStorage.removeItem("hyundai_ai_token");
        localStorage.removeItem("hyundai_ai_user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: async (payload: { name: string; email: string; password: string }) => {
    const { data } = await apiClient.post<AuthResponse>("/auth/register", payload);
    return data;
  },
  login: async (payload: { email: string; password: string }) => {
    const { data } = await apiClient.post<AuthResponse>("/auth/login", payload);
    return data;
  },
  getMe: async () => {
    const { data } = await apiClient.get<User>("/auth/me");
    return data;
  },
  updateMe: async (name: string) => {
    const { data } = await apiClient.put<User>("/auth/me", { name });
    return data;
  },
  changePassword: async (payload: { current_password: string; new_password: string }) => {
    const { data } = await apiClient.post<{ message: string }>("/auth/change-password", payload);
    return data;
  },
  forgotPassword: async (email: string) => {
    const { data } = await apiClient.post<{
      message: string;
      email_sent: boolean;
      reset_token?: string | null;
    }>("/auth/forgot-password", { email });
    return data;
  },
  resetPassword: async (payload: { token: string; new_password: string }) => {
    const { data } = await apiClient.post<{ message: string }>("/auth/reset-password", payload);
    return data;
  },
  getSystemStatus: async () => {
    const { data } = await apiClient.get<SystemStatus>("/auth/system-status");
    return data;
  },
};

export const documentsApi = {
  list: async () => {
    const { data } = await apiClient.get<BrochureDocument[]>("/documents");
    return data;
  },
  get: async (id: number) => {
    const { data } = await apiClient.get<BrochureDocumentDetail>(`/documents/${id}`);
    return data;
  },
  upload: async (
    file: File,
    options?: { vehicle_model?: string; model_year?: string; onProgress?: (pct: number) => void }
  ) => {
    const formData = new FormData();
    formData.append("file", file);
    if (options?.vehicle_model?.trim()) {
      formData.append("vehicle_model", options.vehicle_model.trim());
    }
    if (options?.model_year?.trim()) {
      formData.append("model_year", options.model_year.trim());
    }
    const { data } = await apiClient.post<BrochureDocument>("/documents/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (evt) => {
        if (evt.total && options?.onProgress) {
          options.onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return data;
  },
  updateModel: async (id: number, payload: { vehicle_model: string; model_year?: string }) => {
    const { data } = await apiClient.patch<BrochureDocument>(`/documents/${id}`, payload);
    return data;
  },
  reprocess: async (id: number) => {
    const { data } = await apiClient.post<BrochureDocument>(`/documents/${id}/reprocess`);
    return data;
  },
  delete: async (id: number) => {
    const { data } = await apiClient.delete<{ message: string }>(`/documents/${id}`);
    return data;
  },
};

export const chatApi = {
  ask: async (payload: {
    question: string;
    session_id?: number;
    top_k?: number;
    vehicle_model_filter?: string;
  }) => {
    const { data } = await apiClient.post<ChatAskResponse>("/chat/ask", payload);
    return data;
  },
  listSessions: async () => {
    const { data } = await apiClient.get<ChatSession[]>("/chat/sessions");
    return data;
  },
  createSession: async (title = "New Conversation") => {
    const { data } = await apiClient.post<ChatSession>("/chat/sessions", { title });
    return data;
  },
  getSession: async (sessionId: number) => {
    const { data } = await apiClient.get<ChatSessionDetail>(`/chat/sessions/${sessionId}`);
    return data;
  },
  renameSession: async (sessionId: number, title: string) => {
    const { data } = await apiClient.patch<ChatSession>(`/chat/sessions/${sessionId}`, { title });
    return data;
  },
  clearSessionMessages: async (sessionId: number) => {
    const { data } = await apiClient.delete<{ message: string }>(
      `/chat/sessions/${sessionId}/messages`
    );
    return data;
  },
  deleteSession: async (sessionId: number) => {
    const { data } = await apiClient.delete<{ message: string }>(`/chat/sessions/${sessionId}`);
    return data;
  },
};

export const dashboardApi = {
  stats: async () => {
    const { data } = await apiClient.get<DashboardStats>("/dashboard/stats");
    return data;
  },
};
