export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function extractErrorMessage(err: unknown, fallback = "An unexpected error occurred."): string {
  if (typeof err === "object" && err !== null) {
    const maybeAxios = err as {
      response?: { status?: number; data?: { detail?: string | Array<{ msg?: string }> } | string };
      message?: string;
    };
    const data = maybeAxios.response?.data;
    if (typeof data === "object" && data !== null) {
      const detail = data.detail;
      if (typeof detail === "string" && detail.trim()) {
        return detail;
      }
      if (Array.isArray(detail) && detail.length > 0) {
        return detail.map((d) => d.msg || "Validation error").join(", ");
      }
    }
    if (maybeAxios.response?.status === 500 || maybeAxios.response?.status === 502) {
      return "Backend server could not be reached or encountered a server error. Make sure the FastAPI backend is running on port 8000.";
    }
    if (maybeAxios.message) {
      return maybeAxios.message;
    }
  }
  return fallback;
}
