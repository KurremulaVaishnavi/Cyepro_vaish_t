import React, { useEffect, useState } from "react";
import { CheckCircle2, Clock, Cpu, Database, FileCheck2, FileText, ShieldCheck } from "lucide-react";
import { authApi, dashboardApi } from "../services/api";
import type { DashboardStats, SystemStatus } from "../types";

const DELIVERABLES = [
  { name: "1. Authentication Module", detail: "Registration, Login, Forgot/Reset Password, JWT & bcrypt security", done: true },
  { name: "2. Document Management Module", detail: "PDF validation, SHA-256 deduplication, PyMuPDF extraction, FAISS indexing & deletion", done: true },
  { name: "3. AI Chat & RAG Pipeline", detail: "Sentence-Transformers + FAISS retrieval + Groq LLM with page citations & chat history", done: true },
  { name: "4. AI Agent Capabilities", detail: "Alcazar features, Alcazar vs Creta, Variant comparison, i20 vs Aura, General advisor", done: true },
  { name: "5. Documentation & Deployment", detail: "README.md, .env.example, PostgreSQL Alembic migrations, API docs, Docker Compose", done: true },
];

export const DeliverablesPage: React.FC = () => {
  const [sysStatus, setSysStatus] = useState<SystemStatus | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    void authApi.getSystemStatus().then(setSysStatus).catch(() => {});
    void dashboardApi.stats().then(setStats).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-hyundai-navy">5. Expected Deliverables</h1>
        <p className="text-sm text-slate-600 mt-1">
          Live system readiness and complete deliverables status for the Hyundai AI Automotive Assistant.
        </p>
      </div>

      {/* Live Environment Status */}
      <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80 space-y-4">
        <div className="flex items-center gap-2 font-bold text-hyundai-navy">
          <Cpu className="w-5 h-5 text-hyundai-blue" />
          Live Environment &amp; Integration Status
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-hyundai-blue" /> Database
            </div>
            <div className="font-bold text-hyundai-navy mt-1">
              {sysStatus?.database_backend || "Checking..."}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-hyundai-blue" /> Vector Store
            </div>
            <div className="font-bold text-hyundai-navy mt-1">
              {sysStatus?.vector_store || "FAISS (Persistent)"}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5 text-hyundai-blue" /> Indexed Brochures
            </div>
            <div className="font-bold text-hyundai-navy mt-1">
              {stats ? `${stats.completed_documents} completed` : "Loading..."}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-hyundai-blue" /> Groq LLM Key
            </div>
            <div className="mt-1 font-bold">
              {sysStatus ? (
                sysStatus.groq_configured ? (
                  <span className="text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Ready
                  </span>
                ) : (
                  <span className="text-amber-700 inline-flex items-center gap-1 text-xs">
                    <Clock className="w-3.5 h-3.5" /> Set GROQ_API_KEY in .env
                  </span>
                )
              ) : (
                "Checking..."
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Deliverables List */}
      <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80 space-y-4">
        <h2 className="font-bold text-hyundai-navy text-base">Project Deliverables Checklist</h2>
        <div className="divide-y divide-slate-100">
          {DELIVERABLES.map((item) => (
            <div key={item.name} className="py-3.5 flex items-start justify-between gap-4">
              <div>
                <div className="font-semibold text-slate-800 text-sm">{item.name}</div>
                <div className="text-xs text-slate-500 mt-0.5">{item.detail}</div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Implemented
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
