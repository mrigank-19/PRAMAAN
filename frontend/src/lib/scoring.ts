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

// Computed by the Python scoring service via the backend.
export const fetchScore = () => api<ScoreResult>("/api/score");
