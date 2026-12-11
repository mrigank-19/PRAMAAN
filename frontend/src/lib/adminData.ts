import { api } from "./api";
import type { VerificationResult, VerificationSummary } from "./verification";
import type { Progress } from "./business";
import type { ScoreResult } from "./scoring";
import type { DataSource } from "./dataSources";

export interface PlatformOverview {
  totalSmes: number;
  smesConnected: number;
  totalVerified: number;
  totalFlagged: number;
  totalUnconfirmed: number;
  pendingVerificationRequests: number;
  excludedForFraud: number;
  registeredLenders: number;
  passportsGenerated: number;
  passportsShared: number;
}

export interface SmeRow {
  id: string;
  businessName: string;
  industry: string | null;
  sourcesConnected: number;
  sourcesTotal: number;
  progress: Progress;
  verified: number;
  flagged: number;
  unconfirmed: number;
  passportGenerated: boolean;
  sharedWithCount: number;
  netScore: number | null;
  excluded: boolean | null;
}

export interface SmeDetail extends SmeRow {
  personaType: string | null;
  dataSources: DataSource[];
  verification: VerificationResult[];
  score?: ScoreResult;
  scoreError?: string;
}

export interface SmeVerificationGroup {
  id: string;
  businessName: string;
  summary: VerificationSummary;
  results: VerificationResult[];
}

const admin = { realm: "admin" as const };

export const fetchOverview = () => api<PlatformOverview>("/api/admin/overview", admin);
export const fetchSmeRows = () => api<SmeRow[]>("/api/admin/smes", admin);
export const fetchSmeDetail = (id: string) => api<SmeDetail>(`/api/admin/smes/${id}`, admin);
export const fetchVerificationGroups = () => api<SmeVerificationGroup[]>("/api/admin/verification", admin);
