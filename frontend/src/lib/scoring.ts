import { api } from "./api";

export interface FactorReason {
  factor: string;
  contribution: number;
  detail: string;
}

export interface MacroReason {
  label: string;
  points: number;
  note: string;
}

export interface ScoreResult {
  sme_id: string;
  business_name: string;
  industry: string;
  base_score: number;
  macro_adjustment: number;
  net_score: number;
  reasons: FactorReason[];
  macro_reasons: MacroReason[];
  excluded: boolean;
  exclusion_reason: string | null;
}

// Full breakdown above is admin-only (see lib/adminData.ts). Owners get the number and a band:
// how the score is built is proprietary.
export interface OwnerScore {
  net_score: number | null;
  band: "Excellent" | "Good" | "Fair" | "Building" | null;
  excluded: boolean;
  message?: string;
}

export const fetchScore = () => api<OwnerScore>("/api/score");
