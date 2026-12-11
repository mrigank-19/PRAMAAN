// The "N of 8 verification steps completed" figure the Dashboard shows,
// per the agreed definition: account, business details, identity check,
// bank, GST, invoices, shipping, and one of utility/marketplace.
import { getEffectiveDataSources } from "./connectData";

const REQUIRED_SOURCES = ["bank", "gst", "invoices", "shipping"] as const;
const OPTIONAL_SOURCES = ["utility", "marketplace"] as const;

export interface OnboardingProgress {
  completed: number;
  total: number;
  isComplete: boolean;
}

export function computeProgress(smeId: string): OnboardingProgress {
  const sources = getEffectiveDataSources(smeId);
  const isConnected = (type: string) => sources.find((s) => s.source_type === type)?.status === "connected";

  // Demo personas stand in for an already-onboarded account, so account
  // creation, business details and identity check count as done (3 steps).
  let completed = 3;
  completed += REQUIRED_SOURCES.filter(isConnected).length;
  if (OPTIONAL_SOURCES.some(isConnected)) completed += 1;

  const total = 3 + REQUIRED_SOURCES.length + 1; // 8
  return { completed, total, isComplete: completed >= total };
}
