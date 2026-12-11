import { api } from "./api";

export interface BusinessDetails {
  businessName: string;
  industry: string;
  gstin: string;
  address: string;
  yearsInOperation: number;
}

export interface IdentityCheck {
  ownerPan: string;
  ownerAadhaarMasked: string;
  verified: boolean;
  verifiedAt: string;
}

export interface Progress {
  completed: number;
  total: number;
  isComplete: boolean;
}

export interface BusinessProfile {
  details: BusinessDetails | null;
  identity: IdentityCheck | null;
  consentGiven: boolean;
  anySourceConnected: boolean;
  onboardingStep: number;
  onboardingComplete: boolean;
  progress: Progress;
}

export const fetchBusiness = () => api<BusinessProfile>("/api/business");

export const saveBusinessDetails = (details: BusinessDetails) =>
  api<BusinessProfile>("/api/business/details", { method: "PUT", body: details });

export const runIdentityCheck = (ownerPan: string, aadhaar: string) =>
  api<BusinessProfile>("/api/business/identity", { method: "POST", body: { ownerPan, aadhaar } });

export const giveConsent = () => api<BusinessProfile>("/api/business/consent", { method: "POST" });

export const setOnboardingStep = (step: number) =>
  api<BusinessProfile>("/api/business/onboarding-step", { method: "PUT", body: { step } });

export const fetchProgress = () => api<Progress>("/api/progress");
