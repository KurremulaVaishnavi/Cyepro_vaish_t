import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  Edit3,
  History,
  MessageSquare,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { chatApi } from "../services/api";
import type { ChatSession } from "../types";
import { extractErrorMessage, formatDateTime } from "../utils/formatters";

export const ChatHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameTitle, setRenameTitle] = useState("");

  const loadSessions = async () => {
    try {
      const list = await chatApi.listSessions();
      setSessions(list);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load chat history."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSessions();
  }, []);

  const handleDelete = async (id: number) => {
    if (!window.confirm("Delete this conversation permanently?")) return;
    try {
      await chatApi.deleteSession(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to delete conversation."));
    }
  };

  const handleSaveRename = async (id: number) => {
    if (!renameTitle.trim()) return;
    try {
      const updated = await chatApi.renameSession(id, renameTitle.trim());
      setSessions((prev) => prev.map((s) => (s.id === id ? updated : s)));
      setRenamingId(null);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to rename conversation."));
    }
  };

  const filtered = sessions.filter((s) =>
    s.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-hyundai-navy">Chat History</h1>
          <p className="text-sm text-slate-500 mt-1">
            Review, reopen, rename, or remove your saved Hyundai consultation threads.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-card border border-slate-200/80 divide-y divide-slate-100">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading conversations...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <History className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-semibold text-slate-700">No conversations found</h3>
            <p className="text-sm text-slate-500">
              Start a conversation in the AI Assistant to see your history here.
            </p>
          </div>
        ) : (
          filtered.map((sess) => (
            <div
              key={sess.id}
              className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="min-w-0 flex-1">
                {renamingId === sess.id ? (
                  <div className="flex items-center gap-2 max-w-md">
                    <input
                      type="text"
                      value={renameTitle}
                      onChange={(e) => setRenameTitle(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                      autoFocus
                    />
                    <button
                      onClick={() => void handleSaveRename(sess.id)}
                      className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setRenamingId(null)}
                      className="p-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => navigate(`/assistant/${sess.id}`)}
                    className="text-left group"
                  >
                    <div className="font-semibold text-hyundai-navy group-hover:text-hyundai-blue flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 shrink-0 text-hyundai-blue" />
                      <span className="truncate">{sess.title}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {sess.message_count} messages &bull; Last updated {formatDateTime(sess.updated_at)}
                    </div>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => navigate(`/assistant/${sess.id}`)}
                  className="px-3.5 py-1.5 rounded-xl bg-hyundai-sky text-hyundai-navy text-xs font-semibold hover:bg-hyundai-blue hover:text-white transition-colors"
                >
                  Open Chat
                </button>
                <button
                  onClick={() => {
                    setRenamingId(sess.id);
                    setRenameTitle(sess.title);
                  }}
                  className="p-2 rounded-lg text-slate-500 hover:text-hyundai-navy hover:bg-slate-100"
                  title="Rename conversation"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => void handleDelete(sess.id)}
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                  title="Delete conversation"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
