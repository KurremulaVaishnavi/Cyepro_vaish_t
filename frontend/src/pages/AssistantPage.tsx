import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  BookOpen,
  Bot,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  Eraser,
  FolderUp,
  MessageSquarePlus,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  Sparkles,
  Trash2,
  User as UserIcon,
  X,
} from "lucide-react";
import { chatApi, documentsApi } from "../services/api";
import type { BrochureDocument, ChatMessage, ChatSession, SourceCitation } from "../types";
import { extractErrorMessage, formatDateTime } from "../utils/formatters";

const SUGGESTED_QUESTIONS = [
  "What are the features of Hyundai Alcazar?",
  "Explain the specifications of Alcazar.",
  "Compare Hyundai Alcazar and Hyundai Creta.",
  "What is the difference between Alcazar Signature and Prestige variants?",
  "Compare Hyundai i20 and Hyundai Aura.",
  "Which Hyundai vehicle is suitable for a family of six?",
  "Which vehicle offers better comfort and safety?",
  "Explain the engine specifications of Alcazar.",
  "Which variant provides better technology features?",
];

export const AssistantPage: React.FC = () => {
  const { sessionId: routeSessionId } = useParams<{ sessionId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(
    routeSessionId ? Number(routeSessionId) : null
  );
  const [activeTitle, setActiveTitle] = useState("New Conversation");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [documents, setDocuments] = useState<BrochureDocument[]>([]);
  const [modelFilter, setModelFilter] = useState<string>("");

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedSources, setExpandedSources] = useState<Record<number, boolean>>({});

  // Rename session state
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending]);

  const loadSessionsAndDocs = useCallback(async () => {
    try {
      const [sessList, docList] = await Promise.all([
        chatApi.listSessions(),
        documentsApi.list(),
      ]);
      setSessions(sessList);
      setDocuments(docList.filter((d) => d.processing_status === "Completed"));
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load chat workspace."));
    }
  }, []);

  useEffect(() => {
    void loadSessionsAndDocs();
  }, [loadSessionsAndDocs]);

  const loadSessionMessages = useCallback(async (id: number) => {
    setLoadingSession(true);
    setError(null);
    try {
      const detail = await chatApi.getSession(id);
      setActiveSessionId(detail.id);
      setActiveTitle(detail.title);
      setMessages(detail.messages);
    } catch (err) {
      setError(extractErrorMessage(err, "Could not load selected conversation."));
      setActiveSessionId(null);
      setMessages([]);
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    const prefill = searchParams.get("q");
    if (prefill) {
      setInput(prefill);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (routeSessionId) {
      const parsed = Number(routeSessionId);
      if (!Number.isNaN(parsed)) {
        void loadSessionMessages(parsed);
      }
    } else {
      setActiveSessionId(null);
      setActiveTitle("New Conversation");
      setMessages([]);
    }
  }, [routeSessionId, loadSessionMessages]);

  const handleNewConversation = () => {
    setActiveSessionId(null);
    setActiveTitle("New Conversation");
    setMessages([]);
    setError(null);
    navigate("/assistant");
  };

  const handleSelectSession = (id: number) => {
    navigate(`/assistant/${id}`);
  };

  const handleClearConversation = async () => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }
    if (!window.confirm("Clear all messages in this conversation?")) return;
    try {
      await chatApi.clearSessionMessages(activeSessionId);
      setMessages([]);
      await loadSessionsAndDocs();
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to clear conversation."));
    }
  };

  const handleDeleteSession = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Delete this conversation permanently?")) return;
    try {
      await chatApi.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSessionId === id) {
        handleNewConversation();
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to delete conversation."));
    }
  };

  const startRename = (sess: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingId(sess.id);
    setRenameValue(sess.title);
  };

  const saveRename = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!renameValue.trim()) return;
    try {
      const updated = await chatApi.renameSession(id, renameValue.trim());
      setSessions((prev) => prev.map((s) => (s.id === id ? updated : s)));
      if (activeSessionId === id) setActiveTitle(updated.title);
      setRenamingId(null);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to rename conversation."));
    }
  };

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;

    setError(null);
    setInput("");
    setSending(true);

    // Optimistically display user message
    const optimisticUserMsg: ChatMessage = {
      id: Date.now(),
      session_id: activeSessionId || 0,
      role: "user",
      content: trimmed,
      source_documents: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const res = await chatApi.ask({
        question: trimmed,
        session_id: activeSessionId ?? undefined,
        vehicle_model_filter: modelFilter || undefined,
      });

      setMessages((prev) => [
        ...prev.slice(0, -1),
        res.user_message,
        res.assistant_message,
      ]);
      setActiveSessionId(res.session_id);
      setActiveTitle(res.session_title);
      await loadSessionsAndDocs();

      if (!routeSessionId || Number(routeSessionId) !== res.session_id) {
        navigate(`/assistant/${res.session_id}`, { replace: true });
      }
    } catch (err) {
      setMessages((prev) => prev.slice(0, -1));
      setInput(trimmed);
      setError(extractErrorMessage(err, "Failed to get response from Hyundai AI Assistant."));
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendQuestion(input);
    }
  };

  const uniqueModels = Array.from(new Set(documents.map((d) => d.vehicle_model)));

  return (
    <div className="h-[calc(100vh-7rem)] lg:h-[calc(100vh-4rem)] flex bg-white rounded-2xl shadow-card border border-slate-200/80 overflow-hidden">
      {/* Left Conversations Sidebar */}
      {sidebarOpen && (
        <aside className="w-72 border-r border-slate-200 bg-slate-50/70 flex flex-col shrink-0">
          <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <button
              onClick={handleNewConversation}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white text-xs font-semibold transition-colors"
            >
              <MessageSquarePlus className="w-4 h-4" />
              New Conversation
            </button>
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8 px-3">
                No previous conversations yet. Ask a Hyundai question to start!
              </p>
            ) : (
              sessions.map((sess) => {
                const isActive = sess.id === activeSessionId;
                return (
                  <div
                    key={sess.id}
                    onClick={() => handleSelectSession(sess.id)}
                    className={`group rounded-xl px-3 py-2.5 cursor-pointer transition-colors ${
                      isActive
                        ? "bg-hyundai-sky text-hyundai-navy border border-hyundai-blue/30"
                        : "hover:bg-slate-200/60 text-slate-700"
                    }`}
                  >
                    {renamingId === sess.id ? (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="flex-1 px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                          autoFocus
                        />
                        <button
                          onClick={(e) => void saveRename(sess.id, e)}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRenamingId(null);
                          }}
                          className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{sess.title}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {sess.message_count} msgs &bull; {formatDateTime(sess.updated_at)}
                          </div>
                        </div>
                        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                          <button
                            onClick={(e) => startRename(sess, e)}
                            className="p-1 rounded hover:bg-white text-slate-500 hover:text-hyundai-navy"
                            title="Rename"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => void handleDeleteSession(sess.id, e)}
                            className="p-1 rounded hover:bg-white text-slate-500 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* Main Chat Window */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Chat Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                title="Show conversation history"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <div className="w-9 h-9 rounded-xl bg-hyundai-navy text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-hyundai-blue" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-hyundai-navy truncate">{activeTitle}</h1>
              <p className="text-xs text-slate-500">
                {documents.length} indexed brochure{documents.length === 1 ? "" : "s"} active
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {uniqueModels.length > 0 && (
              <select
                value={modelFilter}
                onChange={(e) => setModelFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
                title="Filter retrieval to a specific Hyundai model"
              >
                <option value="">All Uploaded Models</option>
                {uniqueModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}
            <button
              onClick={() => void handleClearConversation()}
              disabled={messages.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <Eraser className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50/40">
          {documents.length === 0 && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                <div>
                  <span className="font-semibold">No Hyundai brochures uploaded yet.</span>{" "}
                  Upload at least one official Hyundai PDF brochure first so the AI can answer from real specs.
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate("/documents")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white text-xs font-semibold shrink-0 transition-colors"
              >
                <FolderUp className="w-3.5 h-3.5" />
                Upload Brochures
              </button>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="flex-1">{error}</span>
            </div>
          )}

          {loadingSession ? (
            <div className="py-16 text-center text-sm text-slate-500">
              Loading conversation history...
            </div>
          ) : messages.length === 0 ? (
            <div className="max-w-3xl mx-auto py-6 space-y-6">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-hyundai-navy text-white flex items-center justify-center mx-auto shadow-sm">
                  <Car className="w-7 h-7 text-hyundai-blue" />
                </div>
                <h2 className="text-xl font-bold text-hyundai-navy">
                  Hyundai AI Automotive Consultant
                </h2>
                <p className="text-sm text-slate-500 max-w-xl mx-auto">
                  Ask about features, engine specs, variant differences, model comparisons, or
                  vehicle recommendations grounded strictly in your uploaded Hyundai PDF brochures.
                </p>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                  <Sparkles className="w-3.5 h-3.5 text-hyundai-blue" />
                  Suggested Questions
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendQuestion(q)}
                      className="text-left p-3 rounded-xl bg-white border border-slate-200 hover:border-hyundai-blue hover:bg-hyundai-sky/30 text-xs font-medium text-slate-700 transition-all shadow-2xs"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              const sources: SourceCitation[] = Array.isArray(msg.source_documents)
                ? msg.source_documents
                : [];
              const sourcesExpanded = !!expandedSources[msg.id];

              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-hyundai-navy text-white flex items-center justify-center shrink-0 mt-1">
                      <Bot className="w-4 h-4 text-hyundai-blue" />
                    </div>
                  )}

                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 shadow-2xs ${
                      isUser
                        ? "bg-hyundai-navy text-white rounded-tr-xs"
                        : "bg-white border border-slate-200 text-slate-800 rounded-tl-xs"
                    }`}
                  >
                    {isUser ? (
                      <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : (
                      <div className="hyundai-markdown text-sm">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    )}

                    {!isUser && sources.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSources((prev) => ({
                              ...prev,
                              [msg.id]: !prev[msg.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-hyundai-navy hover:text-hyundai-blue"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Source References ({sources.length})
                          {sourcesExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {sourcesExpanded && (
                          <div className="mt-2.5 space-y-2">
                            {sources.map((src, idx) => (
                              <div
                                key={`${src.document_id}-${src.page_number}-${idx}`}
                                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
                              >
                                <div className="font-semibold text-hyundai-navy flex flex-wrap items-center gap-2">
                                  <span>{src.document_name}</span>
                                  <span className="px-2 py-0.5 rounded-full bg-hyundai-sky text-hyundai-navy text-[10px]">
                                    Page {src.page_number}
                                  </span>
                                  <span className="text-slate-500 font-normal">
                                    {src.vehicle_model}
                                    {src.model_year && src.model_year !== "Unspecified"
                                      ? ` (${src.model_year})`
                                      : ""}
                                  </span>
                                </div>
                                <p className="text-slate-600 mt-1 leading-relaxed">{src.snippet}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-xl bg-hyundai-blue text-white flex items-center justify-center shrink-0 mt-1">
                      <UserIcon className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-xl bg-hyundai-navy text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-hyundai-blue" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-xs px-4 py-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-hyundai-blue animate-bounce" />
                <span
                  className="w-2 h-2 rounded-full bg-hyundai-blue animate-bounce"
                  style={{ animationDelay: "0.15s" }}
                />
                <span
                  className="w-2 h-2 rounded-full bg-hyundai-blue animate-bounce"
                  style={{ animationDelay: "0.3s" }}
                />
                <span className="text-xs text-slate-500 ml-1">
                  Retrieving brochure context &amp; analyzing...
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={handleFormSubmit} className="p-4 border-t border-slate-200 bg-white">
          <div className="flex items-end gap-3">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about Hyundai Alcazar features, Creta comparison, i20 vs Aura, variants, or recommendations..."
              className="flex-1 resize-none px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue focus:border-hyundai-blue"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="px-5 py-3 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white font-semibold text-sm flex items-center gap-2 transition-colors disabled:opacity-50 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Answers are strictly grounded in uploaded Hyundai PDF brochures. Press Enter to send, Shift+Enter for new line.
          </p>
        </form>
      </div>
    </div>
  );
};
