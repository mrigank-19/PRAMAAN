// Mock business-profile storage for Stage 2 (onboarding). No backend yet —
// this gets replaced by real Spring Boot APIs writing to the `smes` table
// (see database/schema.sql) in a later stage.

export interface BusinessDetails {
  businessName: string;
  industry: string;
  gstin: string;
  address: string;
  yearsInOperation: string;
}

export interface IdentityCheck {
  ownerPan: string;
  ownerAadhaarMasked: string; // only last 4 digits kept, rest shown as X
  verified: boolean;
  verifiedAt: string | null;
}

export interface FirstDataSource {
  sourceType: "bank" | "gst" | "invoices";
  connected: boolean;
  connectedAt: string | null;
}

export interface Consent {
  given: boolean;
  givenAt: string | null;
}

export interface BusinessProfile {
  details: BusinessDetails | null;
  identity: IdentityCheck | null;
  firstDataSource: FirstDataSource | null;
  consent: Consent | null;
}

const BUSINESS_KEY = "cb_business";
const STEP_KEY = "cb_onboarding_step";

const EMPTY_PROFILE: BusinessProfile = {
  details: null,
  identity: null,
  firstDataSource: null,
  consent: null,
};

export function getBusinessProfile(): BusinessProfile {
  const raw = localStorage.getItem(BUSINESS_KEY);
  return raw ? (JSON.parse(raw) as BusinessProfile) : EMPTY_PROFILE;
}

// Called on a fresh signup so a new account never inherits onboarding
// progress left over from a previous account tested in the same browser.
export function resetBusinessProfile(): void {
  localStorage.removeItem(BUSINESS_KEY);
  localStorage.removeItem(STEP_KEY);
}

function saveProfile(profile: BusinessProfile): void {
  localStorage.setItem(BUSINESS_KEY, JSON.stringify(profile));
}

export function saveBusinessDetails(details: BusinessDetails): void {
  const profile = getBusinessProfile();
  saveProfile({ ...profile, details });
}

export function maskAadhaar(aadhaar: string): string {
  const digits = aadhaar.replace(/\D/g, "");
  const last4 = digits.slice(-4);
  return `XXXX-XXXX-${last4.padStart(4, "X")}`;
}

// Simulated DigiLocker identity check. Always "succeeds" if both fields are
// filled with plausible-looking values — this is not a real PAN/Aadhaar check.
export function runIdentityCheck(ownerPan: string, aadhaar: string): IdentityCheck {
  const identity: IdentityCheck = {
    ownerPan: ownerPan.toUpperCase(),
    ownerAadhaarMasked: maskAadhaar(aadhaar),
    verified: true,
    verifiedAt: new Date().toISOString(),
  };
  const profile = getBusinessProfile();
  saveProfile({ ...profile, identity });
  return identity;
}

// Simulated data-source connection (no real Account Aggregator / bank call).
export function connectFirstDataSource(sourceType: FirstDataSource["sourceType"]): FirstDataSource {
  const source: FirstDataSource = {
    sourceType,
    connected: true,
    connectedAt: new Date().toISOString(),
  };
  const profile = getBusinessProfile();
  saveProfile({ ...profile, firstDataSource: source });
  return source;
}

export function giveConsent(): Consent {
  const consent: Consent = { given: true, givenAt: new Date().toISOString() };
  const profile = getBusinessProfile();
  saveProfile({ ...profile, consent });
  return consent;
}

export function isOnboardingComplete(): boolean {
  const p = getBusinessProfile();
  return Boolean(p.details && p.identity?.verified && p.firstDataSource?.connected && p.consent?.given);
}

export function getOnboardingStep(): number {
  const raw = localStorage.getItem(STEP_KEY);
  return raw ? Number(raw) : 0;
}

export function setOnboardingStep(step: number): void {
  localStorage.setItem(STEP_KEY, String(step));
}
