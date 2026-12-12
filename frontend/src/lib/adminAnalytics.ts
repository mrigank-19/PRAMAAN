import { api } from "./api";

const admin = { realm: "admin" as const };

export interface Kpis {
  disbursed24hAmount: number;
  disbursed24hCount: number;
  disbursed7dAmount: number;
  disbursed30dAmount: number;
  applications30d: number;
  approvalRatePct: number;
  activeLoans: number;
  outstandingAmount: number;
  overdueLoans: number;
  overduePct: number;
  npaLoans: number;
  npaRatePct: number;
  npaAmountPct: number;
  waitingForDecision: number;
  awaitingPayout: number;
  totalSmes: number;
  passportsIssued: number;
  averageScore: number;
  excludedForFraud: number;
}

export interface IndustryRow {
  industry: string;
  loans: number;
  disbursedAmount: number;
  defaulted: number;
  defaultRatePct: number;
  overdue: number;
  avgScore: number;
}

export interface BandRow {
  band: string;
  loans: number;
  defaulted: number;
  defaultRatePct: number;
}

export interface TrendRow {
  day: string;
  amount: number;
  loans: number;
}

export interface LenderRow {
  lender: string;
  criteria: string;
  applications: number;
  approvalRatePct: number | null;
  disbursedAmount: number;
  defaulted: number;
  defaultRatePct: number | null;
}

export interface Analytics {
  kpis: Kpis;
  loanBook: { synthetic: number; real: number };
  byIndustry: IndustryRow[];
  byScoreBand: BandRow[];
  disbursementTrend: TrendRow[];
  funnel: { applied: number; approved: number; disbursed: number; repaid: number; defaulted: number };
  lenders: LenderRow[];
}

export interface LoanRow {
  id: string;
  lenderId: string;
  lenderName: string;
  borrowerName: string;
  industry: string;
  scoreAtApplication: number | null;
  amountRequested: number;
  amountDisbursed: number | null;
  interestRate: number | null;
  tenorMonths: number;
  status: "applied" | "approved" | "rejected" | "disbursed" | "closed" | "defaulted";
  daysPastDue: number;
  synthetic: boolean;
  appliedAt: string;
  decidedAt: string | null;
  disbursedAt: string | null;
}

export interface Connector {
  id: string;
  name: string;
  status: "active" | "degraded" | "down" | "off";
  uptimePct?: number;
  latencyMs?: number;
  successPct?: number;
  connections: number;
  what: string;
  lastSync: string | null;
  network?: string;
  latestBlock?: number | null;
}

export interface ApiCall {
  at: string;
  connector: string;
  endpoint: string;
  hash: string;
  status: string;
  ms: number;
  business: string;
}

export interface SystemHealth {
  backend: { ok: boolean };
  database: { ok: boolean; latencyMs: number };
  scoring: { ok: boolean };
  chain: {
    enabled: boolean;
    network: string;
    contract: string | null;
    ok: boolean;
    latestBlock: number | null;
    passportsAnchored: number;
    passportsPending: number;
    passportsFailed: number;
  };
  connectors: Connector[];
  recentCalls: ApiCall[];
}

export const fetchAnalytics = () => api<Analytics>("/api/admin/analytics", admin);
export const fetchSystem = () => api<SystemHealth>("/api/admin/system", admin);
export const fetchLoans = (status: string, limit: number, offset: number) =>
  api<{ total: number; rows: LoanRow[] }>(`/api/admin/loans?status=${status}&limit=${limit}&offset=${offset}`, admin);

export interface ConsentRow {
  id: string;
  smeId: string;
  businessName: string | null;
  lender: string;
  sharedAt: string;
  revokedAt: string | null;
  status: "active" | "revoked";
  consentGivenAt: string | null;
  passportId: string | null;
  chainStatus: string | null;
  chainTx: string | null;
}

export interface ConsentPage {
  summary: { active: number; revoked: number; businessesSharing: number; lendersWithAccess: number };
  total: number;
  rows: ConsentRow[];
}

export interface AuditRow {
  at: string;
  actorType: "owner" | "admin" | "system";
  actor: string | null;
  action: string;
  detail: string | null;
  smeId: string | null;
  businessName: string | null;
  passportId: string | null;
  chainTx: string | null;
  chainStatus: string | null;
}

export interface AuditPage {
  total: number;
  rows: AuditRow[];
  actions: string[];
}

export const fetchConsents = (status: string, limit: number, offset: number) =>
  api<ConsentPage>(`/api/admin/consents?status=${status}&limit=${limit}&offset=${offset}`, admin);
export const fetchAudit = (action: string, limit: number, offset: number) =>
  api<AuditPage>(`/api/admin/audit?action=${encodeURIComponent(action)}&limit=${limit}&offset=${offset}`, admin);

export const fetchSmeAudit = (smeId: string, limit = 8) =>
  api<AuditPage>(`/api/admin/audit?sme=${smeId}&limit=${limit}&offset=0`, admin);
