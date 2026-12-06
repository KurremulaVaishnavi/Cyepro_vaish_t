import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Edit3,
  Eye,
  FileText,
  FolderUp,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { StatusBadge } from "../components/StatusBadge";
import { documentsApi } from "../services/api";
import type { BrochureDocument, BrochureDocumentDetail } from "../types";
import { extractErrorMessage, formatDateTime, formatFileSize } from "../utils/formatters";

export const DocumentsPage: React.FC = () => {
  const [documents, setDocuments] = useState<BrochureDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [manualModel, setManualModel] = useState("");
  const [manualYear, setManualYear] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Edit model state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editModelValue, setEditModelValue] = useState("");
  const [editYearValue, setEditYearValue] = useState("");

  // View details modal state
  const [viewingDoc, setViewingDoc] = useState<BrochureDocumentDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const fetchDocuments = useCallback(async () => {
    try {
      const list = await documentsApi.list();
      setDocuments(list);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load uploaded brochures."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDocuments();
  }, [fetchDocuments]);

  const validateSelectedFile = (file: File): boolean => {
    setError(null);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Invalid file type. Only official PDF (.pdf) brochures are supported.");
      return false;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError("File size exceeds 25 MB limit.");
      return false;
    }
    return true;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && validateSelectedFile(file)) {
      setSelectedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && validateSelectedFile(file)) {
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setError(null);
    setSuccessMsg(null);
    setUploading(true);
    setUploadProgress(10);

    try {
      const uploaded = await documentsApi.upload(selectedFile, {
        vehicle_model: manualModel,
        model_year: manualYear,
        onProgress: (pct) => setUploadProgress(Math.min(pct, 90)),
      });
      setUploadProgress(100);
      setDocuments((prev) => [uploaded, ...prev]);
      setSelectedFile(null);
      setManualModel("");
      setManualYear("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (uploaded.processing_status === "Completed") {
        setSuccessMsg(
          `Uploaded and indexed '${uploaded.document_name}' (${uploaded.chunk_count} chunks across ${uploaded.page_count} pages).`
        );
      } else {
        setError(uploaded.error_message || "Document uploaded, but text extraction failed.");
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to upload brochure."));
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = async (doc: BrochureDocument) => {
    if (!window.confirm(`Delete '${doc.document_name}' and remove all its indexed vector chunks?`)) {
      return;
    }
    setError(null);
    setSuccessMsg(null);
    try {
      await documentsApi.delete(doc.id);
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setSuccessMsg(`Deleted '${doc.document_name}' and its vector embeddings.`);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to delete document."));
    }
  };

  const handleReprocess = async (doc: BrochureDocument) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await documentsApi.reprocess(doc.id);
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
      setSuccessMsg(`Reprocessed '${updated.document_name}' (${updated.processing_status}).`);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to reprocess document."));
    }
  };

  const startEditModel = (doc: BrochureDocument) => {
    setEditingId(doc.id);
    setEditModelValue(doc.vehicle_model);
    setEditYearValue(doc.model_year || "");
  };

  const saveEditModel = async (docId: number) => {
    if (!editModelValue.trim()) return;
    setError(null);
    try {
      const updated = await documentsApi.updateModel(docId, {
        vehicle_model: editModelValue.trim(),
        model_year: editYearValue.trim() || undefined,
      });
      setDocuments((prev) => prev.map((d) => (d.id === docId ? updated : d)));
      setEditingId(null);
      setSuccessMsg(`Updated vehicle model to '${updated.vehicle_model}'.`);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update vehicle model."));
    }
  };

  const openDocumentDetails = async (docId: number) => {
    setLoadingDetail(true);
    try {
      const detail = await documentsApi.get(docId);
      setViewingDoc(detail);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to fetch document details."));
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-hyundai-navy">Document Management</h1>
        <p className="text-sm text-slate-500 mt-1">
          Upload official Hyundai PDF brochures. Documents are automatically extracted, chunked,
          embedded with HuggingFace Sentence Transformers, and indexed into FAISS.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2.5">
          <Check className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="flex-1">{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Upload Dropzone Card */}
      <div className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80 space-y-5">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
            dragActive
              ? "border-hyundai-blue bg-hyundai-sky/50"
              : "border-slate-300 hover:border-hyundai-blue hover:bg-slate-50/70"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="w-12 h-12 rounded-2xl bg-hyundai-sky text-hyundai-navy flex items-center justify-center mx-auto mb-3">
            <UploadCloud className="w-6 h-6 text-hyundai-blue" />
          </div>
          {selectedFile ? (
            <div>
              <p className="font-semibold text-hyundai-navy">{selectedFile.name}</p>
              <p className="text-xs text-slate-500 mt-1">
                {formatFileSize(selectedFile.size)} &bull; Click to choose another PDF
              </p>
            </div>
          ) : (
            <div>
              <p className="font-semibold text-slate-800">
                Drag and drop a Hyundai PDF brochure here, or click to browse
              </p>
              <p className="text-xs text-slate-500 mt-1">
                PDF files only &bull; Maximum size 25 MB &bull; Duplicate files prevented via SHA-256
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Vehicle Model (Optional — auto-detected)
            </label>
            <input
              type="text"
              value={manualModel}
              onChange={(e) => setManualModel(e.target.value)}
              placeholder="e.g. Hyundai Alcazar"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Model Year (Optional — auto-detected)
            </label>
            <input
              type="text"
              value={manualYear}
              onChange={(e) => setManualYear(e.target.value)}
              placeholder="e.g. 2025"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-hyundai-blue"
            />
          </div>
          <button
            type="button"
            disabled={!selectedFile || uploading}
            onClick={handleUpload}
            className="w-full py-2.5 px-5 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing Brochure...
              </>
            ) : (
              <>
                <FolderUp className="w-4 h-4" />
                Upload &amp; Index Brochure
              </>
            )}
          </button>
        </div>

        {uploading && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-medium text-slate-600">
              <span>Extracting text &amp; generating vector embeddings...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-hyundai-blue transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Document Table */}
      <div className="bg-white rounded-2xl shadow-card border border-slate-200/80 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-hyundai-navy">
            Uploaded Brochures ({documents.length})
          </h2>
          <button
            onClick={() => void fetchDocuments()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-hyundai-navy px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-500 text-sm">Loading brochures...</div>
        ) : documents.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-semibold text-slate-700">No brochures uploaded yet</h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Upload official Hyundai PDF brochures (e.g., Alcazar, Creta, i20, Aura) above so the AI
              Automotive Assistant can answer customer questions accurately.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">Document Name</th>
                  <th className="px-6 py-3.5 font-semibold">Hyundai Vehicle Model</th>
                  <th className="px-6 py-3.5 font-semibold">Upload Date</th>
                  <th className="px-6 py-3.5 font-semibold">File Size</th>
                  <th className="px-6 py-3.5 font-semibold">Status</th>
                  <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-800">{doc.document_name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {doc.page_count} pages &bull; {doc.chunk_count} chunks
                      </div>
                      {doc.error_message && (
                        <div className="text-xs text-rose-600 mt-1">{doc.error_message}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {editingId === doc.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={editModelValue}
                            onChange={(e) => setEditModelValue(e.target.value)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs w-36"
                            placeholder="Vehicle model"
                          />
                          <input
                            type="text"
                            value={editYearValue}
                            onChange={(e) => setEditYearValue(e.target.value)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs w-20"
                            placeholder="Year"
                          />
                          <button
                            onClick={() => void saveEditModel(doc.id)}
                            className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            title="Save model"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1 rounded bg-slate-200 text-slate-700 hover:bg-slate-300"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div>
                            <span className="font-medium text-slate-800">{doc.vehicle_model}</span>
                            {doc.model_year && (
                              <span className="ml-1.5 text-xs text-slate-500">({doc.model_year})</span>
                            )}
                            {doc.model_uncertain && (
                              <span className="block text-[11px] text-amber-600 font-medium">
                                Uncertain detection — click edit to confirm
                              </span>
                            )}
                          </div>
                          <button
                            onClick={() => startEditModel(doc)}
                            className="p-1 text-slate-400 hover:text-hyundai-navy rounded"
                            title="Edit vehicle model"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(doc.upload_date)}
                    </td>
                    <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                      {formatFileSize(doc.file_size)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={doc.processing_status} />
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => void openDocumentDetails(doc.id)}
                          className="p-2 rounded-lg text-slate-600 hover:text-hyundai-navy hover:bg-slate-100"
                          title="View extracted chunks"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => void handleReprocess(doc)}
                          className="p-2 rounded-lg text-slate-600 hover:text-hyundai-blue hover:bg-slate-100"
                          title="Reprocess PDF"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => void handleDelete(doc)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete brochure and vectors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {(viewingDoc || loadingDetail) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-hyundai-navy text-white">
              <div>
                <h3 className="font-bold text-base">
                  {viewingDoc?.document_name || "Loading brochure details..."}
                </h3>
                {viewingDoc && (
                  <p className="text-xs text-sky-200 mt-0.5">
                    {viewingDoc.vehicle_model} {viewingDoc.model_year ? `(${viewingDoc.model_year})` : ""} &bull;{" "}
                    {viewingDoc.page_count} pages &bull; {viewingDoc.chunk_count} indexed chunks
                  </p>
                )}
              </div>
              <button
                onClick={() => setViewingDoc(null)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-3">
              {loadingDetail ? (
                <div className="py-12 text-center text-slate-500 text-sm">Loading extracted chunks...</div>
              ) : viewingDoc?.chunks.length ? (
                viewingDoc.chunks.map((chunk) => (
                  <div
                    key={chunk.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-hyundai-navy">
                      <span>
                        Chunk #{chunk.chunk_index + 1} &bull; Page {chunk.page_number}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {chunk.vector_reference}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {chunk.chunk_text}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500 text-center py-8">
                  No extracted text chunks available for this document.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
