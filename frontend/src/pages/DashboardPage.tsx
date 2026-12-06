import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  FileText,
  FolderUp,
  Layers,
  MessageSquare,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../hooks/useAuth";
import { dashboardApi } from "../services/api";
import type { DashboardStats } from "../types";
import { extractErrorMessage, formatDateTime, formatFileSize } from "../utils/formatters";

const STATUS_COLORS: Record<string, string> = {
  Completed: "#059669",
  Processing: "#0284C7",
  Uploaded: "#D97706",
  Failed: "#E11D48",
};

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const data = await dashboardApi.stats();
        setStats(data);
      } catch (err) {
        setError(extractErrorMessage(err, "Unable to load dashboard analytics."));
      } finally {
        setLoading(false);
      }
    };
    void loadStats();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 rounded-2xl bg-slate-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#1F3A3D] via-[#284C50] to-[#3B7A6B] text-white rounded-2xl p-6 sm:p-8 shadow-card flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-100">
            Hyundai AI Automotive Assistant
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">
            Welcome back, {user?.name || "Consultant"}
          </h1>
          <p className="text-emerald-50/90 text-sm mt-1.5 max-w-2xl">
            Manage official Hyundai brochures, chat with the RAG-powered AI assistant, explore
            AI capabilities, and track expected deliverables.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            to="/assistant"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF9F5] text-[#1F3A3D] hover:bg-white text-sm font-semibold transition-colors shadow-xs"
          >
            <Bot className="w-4 h-4" />
            AI Chat
          </Link>
          <Link
            to="/documents"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold transition-colors border border-white/25"
          >
            <FolderUp className="w-4 h-4" />
            Upload Brochure
          </Link>
          <Link
            to="/capabilities"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold transition-colors border border-white/25"
          >
            AI Capabilities
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Total Brochures</span>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-hyundai-navy flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-bold text-hyundai-navy mt-3">
            {stats?.total_brochures ?? 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {stats?.total_chunks_indexed ?? 0} vector chunks indexed
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Processed Documents</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-bold text-emerald-700 mt-3">
            {stats?.completed_documents ?? 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">Ready for RAG retrieval</p>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Failed Documents</span>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-bold text-rose-600 mt-3">
            {stats?.failed_documents ?? 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">Requires PDF check or re-upload</p>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-card border border-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Chat Conversations</span>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-hyundai-navy flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-bold text-hyundai-navy mt-3">
            {stats?.total_conversations ?? 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {stats?.total_messages ?? 0} total messages exchanged
          </p>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-hyundai-navy">Brochures by Hyundai Model</h2>
              <p className="text-xs text-slate-500">Vehicle coverage in your vector knowledge base</p>
            </div>
            <Layers className="w-4 h-4 text-hyundai-blue" />
          </div>
          {stats && stats.model_distribution.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.model_distribution} margin={{ top: 10, right: 16, left: -16, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    dataKey="vehicle_model"
                    tick={{ fontSize: 11, fill: "#475569" }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1F3A3D" radius={[6, 6, 0, 0]} name="Brochures" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400 text-sm">
              <FileText className="w-8 h-8 mb-2 opacity-50" />
              Upload brochures to view model distribution.
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-hyundai-navy">Processing Pipeline Status</h2>
              <p className="text-xs text-slate-500">Ingestion health across uploaded PDFs</p>
            </div>
          </div>
          {stats && stats.status_distribution.length > 0 ? (
            <div className="h-64 flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.status_distribution}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={4}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {stats.status_distribution.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] || "#00AAD2"}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400 text-sm">
              <CheckCircle2 className="w-8 h-8 mb-2 opacity-50" />
              No documents processed yet.
            </div>
          )}
        </div>
      </div>

      {/* Recent Brochures */}
      <div className="bg-white rounded-2xl shadow-card border border-slate-200/80 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-hyundai-navy">Recently Uploaded Brochures</h2>
            <p className="text-xs text-slate-500">Latest PDF brochures added to your repository</p>
          </div>
          <Link
            to="/documents"
            className="inline-flex items-center gap-1 text-sm font-semibold text-hyundai-navy hover:text-hyundai-blue"
          >
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {stats && stats.recent_brochures.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3 font-semibold">Document Name</th>
                  <th className="px-6 py-3 font-semibold">Vehicle Model</th>
                  <th className="px-6 py-3 font-semibold">Size</th>
                  <th className="px-6 py-3 font-semibold">Uploaded</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recent_brochures.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-3.5 font-medium text-slate-800">{doc.document_name}</td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {doc.vehicle_model}
                      {doc.model_year ? ` (${doc.model_year})` : ""}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">{formatFileSize(doc.file_size)}</td>
                    <td className="px-6 py-3.5 text-slate-500">{formatDateTime(doc.upload_date)}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={doc.processing_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-500">
              No Hyundai brochures uploaded yet. Upload your first PDF brochure to begin!
            </p>
            <Link
              to="/documents"
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-hyundai-navy text-white text-sm font-semibold hover:bg-hyundai-navy-light"
            >
              <FolderUp className="w-4 h-4" />
              Go to Document Management
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
