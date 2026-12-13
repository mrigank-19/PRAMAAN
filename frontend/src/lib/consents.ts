import { api, API_BASE, ApiError } from "./api";

export interface ConsentField {
  key: string;
  label: string;
  status: "verified" | "pending" | "not_connected";
  sensitive: boolean;
}

export interface Consent {
  id: string;
  lender: { id: string; name: string; lenderType: string };
  fields: string[];
  fullPassport: boolean;
  fieldsLabel: string;
  purpose: string;
  sharedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  status: "active" | "revoked" | "expired";
}

export interface ShareLink {
  id: string;
  token: string;
  fields: string[];
  fieldsLabel: string;
  createdAt: string;
  expiresAt: string;
  views: number;
  status: "active" | "revoked" | "expired";
}

export interface ConsentEvent {
  at: string;
  action: string;
  detail: string;
  actorType: string;
}

export interface ConsentOverview {
  hasPassport: boolean;
  fields: ConsentField[];
  purposes: string[];
  expiryDays: number[];
  defaultFields: string[];
  consents: Consent[];
  lenders: { id: string; name: string; lenderType: string }[];
  links: ShareLink[];
  history: ConsentEvent[];
  newToken?: string;
}

export interface GrantInput {
  lenderId?: string;
  fields: string[];
  purpose: string;
  expiryDays: number;
}

export const fetchConsents = () => api<ConsentOverview>("/api/consents");
export const grantConsent = (b: GrantInput) => api<ConsentOverview>("/api/consents", { method: "POST", body: b });
export const editConsent = (id: string, b: GrantInput) => api<ConsentOverview>(`/api/consents/${id}`, { method: "PUT", body: b });
export const revokeConsent = (id: string) => api<ConsentOverview>(`/api/consents/${id}`, { method: "DELETE" });
export const regrantConsent = (id: string, expiryDays: number) =>
  api<ConsentOverview>(`/api/consents/${id}/regrant`, { method: "POST", body: { expiryDays } });
export const createShareLink = (fields: string[], expiryDays: number) =>
  api<ConsentOverview>("/api/consents/links", { method: "POST", body: { fields, expiryDays } });
export const revokeShareLink = (id: string) => api<ConsentOverview>(`/api/consents/links/${id}`, { method: "DELETE" });

export const shareUrl = (token: string) => `${window.location.origin}/shared/${token}`;

export interface SharedView {
  business: { name: string; industry: string | null; address: string | null; yearsInOperation: number | null; gstin: string | null };
  passport: { id: string; issuedAt: string; chainStatus: string | null };
  fields: string[];
  fieldsLabel: string;
  expiresAt: string;
  data: {
    score?: { netScore: number; band: string };
    cashflow?: {
      avgMonthlyInflow: number | null;
      annualInflow: number | null;
      avgMonthlyOutflow: number | null;
      netCashFlow: number | null;
      inflowChangePct: number | null;
      monthsOfData: number | null;
    };
    gst?: { filings: number; onTimePct: number };
    invoices?: { invoices: number; withShipment: number; receivableDays: number | null };
    buyers?: { buyerCount: number; topBuyerSharePct: number | null };
    tally?: { connected: boolean };
    bankRaw?: { note: string };
  };
}

/** Public: opened by anyone with the link, so it does not send a sign-in token. */
export async function fetchSharedView(token: string): Promise<SharedView> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/shared/${encodeURIComponent(token)}`);
  } catch {
    throw new ApiError("Couldn't reach PRAMAAN. Try again in a moment.", 0);
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new ApiError((data as { message?: string } | null)?.message || "This link can't be opened.", res.status);
  }
  return data as SharedView;
}

/** What a lender receives when this business applies (owner-only preview; read-only, no lender actions). */
export interface LenderView extends Omit<SharedView, "expiresAt"> {
  lender: { id: string; name: string; lenderType: string | null };
  consent: { active: boolean; purpose: string; sharedAt: string | null; expiresAt: string | null };
  allFields: { key: string; label: string }[];
  application: {
    amount: number;
    interestRate: number;
    tenorMonths: number;
    product: string | null;
    productName: string | null;
    status: string;
    appliedAt: string;
  } | null;
}

export const fetchLenderView = (lenderId: string) => api<LenderView>(`/api/lender-view/${encodeURIComponent(lenderId)}`);
