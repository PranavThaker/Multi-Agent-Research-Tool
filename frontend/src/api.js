import { supabase } from "./supabase.js";
import { slugify } from "./lib/format.js";

// Base URL of the API. Empty = same origin (dev proxy, or the API serving the built frontend).
// Set VITE_API_URL only if the frontend is hosted separately from the backend.
const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Turn a failed response into a readable Error. A 401 means the session is no
// longer valid, so sign out and let the UI show the login page.
async function errorFor(res) {
  if (res.status === 401) {
    await supabase.auth.signOut();
    return new Error("Your session expired. Please log in again.");
  }
  let detail = "";
  try {
    const body = await res.json();
    detail = typeof body.detail === "string" ? body.detail : "";
  } catch {
    /* not JSON */
  }
  if (res.status === 422) return new Error("Topic must be between 3 and 200 characters.");
  return new Error(detail || `Server error (${res.status}). Is the backend running?`);
}

async function request(path, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: { ...(options.headers || {}), ...(await authHeaders()) },
  });
  if (!res.ok) throw await errorFor(res);
  return res.status === 204 ? null : res.json();
}

export const listReports = () => request("/api/reports");
export const getReport = (id) => request(`/api/reports/${id}`);
export const deleteReport = (id) => request(`/api/reports/${id}`, { method: "DELETE" });

// Calls POST /api/research and reads the NDJSON event stream.
// onEvent receives: {type:"step"|"result"|"error", ...}
export async function streamResearch(topic, onEvent, signal) {
  const res = await fetch(`${API}/api/research`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ topic }),
    signal,
  });
  if (!res.ok || !res.body) throw await errorFor(res);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop(); // keep any incomplete trailing line
    for (const line of lines) {
      if (line.trim()) onEvent(JSON.parse(line));
    }
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer));
}

// Downloads the PDF for a saved report. Uses fetch (not a plain link) so the
// login token can be sent, then saves the response as a file.
export async function downloadPdf(id, topic) {
  const res = await fetch(`${API}/api/reports/${id}/pdf`, { headers: await authHeaders() });
  if (!res.ok) throw await errorFor(res);
  const blob = await res.blob();
  saveBlob(blob, `${slugify(topic)}.pdf`);
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
