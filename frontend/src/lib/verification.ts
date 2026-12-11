import { api } from "./api";

export type VerificationStatus = "verified" | "flagged" | "unconfirmed";

export interface VerificationResult {
  sourceType: string;
  status: VerificationStatus;
  detail: string;
}

export interface VerificationSummary {
  verified: number;
  flagged: number;
  unconfirmed: number;
}

export const fetchVerification = () =>
  api<{ results: VerificationResult[]; summary: VerificationSummary }>("/api/verification");
