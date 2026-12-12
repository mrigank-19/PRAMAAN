import { api, API_BASE, ApiError, getToken } from "./api";
import type { DataSource } from "./dataSources";

export type DocStatus = "extracted" | "needs_review" | "verified" | "rejected";
export type DocType = "invoice" | "purchase_order" | "bank_statement" | "gst_return" | "eway_bill" | "utility_bill" | "other";

export interface ExtractedFields {
  number: string;
  party: string;
  amount: number;
  date: string;
  accuracy: number;
  matchesYourRecords?: boolean;
  editedByOwner?: boolean;
}

export interface UploadedDoc {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  docType: DocType;
  status: DocStatus;
  trust: "high" | "medium" | "low";
  extracted: ExtractedFields | null;
  reference: string | null;
  note: string | null;
  uploadedAt: string;
  reviewedAt: string | null;
}

export interface ChecklistItem {
  key: string;
  label: string;
  status: "done" | "missing" | "review";
  detail: string;
  action: { kind: "connect" | "upload" | "review"; source: string | null; docType: DocType | null; reference: string | null } | null;
}

export interface Checklist {
  items: ChecklistItem[];
  verifiedRecords: number;
  awaitingMatch: number;
  progress: { completed: number; total: number; isComplete: boolean };
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ACCEPTED = ".pdf,.png,.jpg,.jpeg";

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  invoice: "Tax invoice",
  purchase_order: "Purchase order",
  bank_statement: "Bank statement",
  gst_return: "GST return",
  eway_bill: "e-Way bill",
  utility_bill: "Utility bill",
  other: "Other document",
};

export const fetchDocuments = () => api<UploadedDoc[]>("/api/documents");
export const fetchChecklist = () => api<Checklist>("/api/documents/checklist");
export const confirmDocument = (id: string) => api<UploadedDoc>(`/api/documents/${id}/confirm`, { method: "POST" });
export const editDocument = (id: string, body: { number?: string; party?: string; amount?: number; date?: string }) =>
  api<UploadedDoc>(`/api/documents/${id}`, { method: "PUT", body });
export const deleteDocument = (id: string) => api<UploadedDoc[]>(`/api/documents/${id}`, { method: "DELETE" });
export const resyncSource = (type: string) => api<DataSource[]>(`/api/data-sources/${type}/resync`, { method: "POST" });

/** Checks size and type in the browser first, so the user hears about it before anything is sent. */
export function checkFile(f: File): string | null {
  if (f.size === 0) return `${f.name} is empty.`;
  if (f.size > MAX_UPLOAD_BYTES) return `${f.name} is larger than 10 MB.`;
  if (!/\.(pdf|png|jpe?g)$/i.test(f.name)) return `${f.name}: only PDF, PNG or JPG files are accepted.`;
  return null;
}

export async function uploadDocument(file: File, docType?: DocType | null, reference?: string | null): Promise<UploadedDoc> {
  const form = new FormData();
  form.append("file", file);
  if (docType) form.append("docType", docType);
  if (reference) form.append("reference", reference);
  const token = getToken("sme");
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/documents`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
  } catch {
    throw new ApiError("Couldn't reach the backend to upload the file.", 0);
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg = (data as { message?: string } | null)?.message;
    throw new ApiError(msg || `Upload failed (HTTP ${res.status}).`, res.status);
  }
  return data as UploadedDoc;
}

/** The uploaded file itself, for a preview. Kept in memory only; revoke the URL when done. */
export async function fetchDocumentFile(id: string): Promise<string | null> {
  const token = getToken("sme");
  try {
    const res = await fetch(`${API_BASE}/api/documents/${id}/file`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: "no-store",
    });
    if (!res.ok) return null;
    return URL.createObjectURL(await res.blob());
  } catch {
    return null;
  }
}
