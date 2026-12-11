// Aggregates data across all SMEs for the admin panel. Reads the same
// fixtures and local state the SME-facing screens use — "the same central
// database" in spirit, since there's no backend yet to actually share one.
import { listSmes, runVerification, summarize, Sme, VerificationResult } from "./verification";
import { getEffectiveDataSources } from "./connectData";
import { computeProgress } from "./progress";
import { getStoredPassport } from "./passport";
import { getSharedLenderIds } from "./sharing";
import lendersData from "../data/lenders.json";

export interface SmeRow {
  sme: Sme;
  connectionStatus: "connected" | "incomplete";
  sourcesConnected: number;
  sourcesTotal: number;
  passportStatus: "generated" | "pending";
  sharedWithCount: number;
  verifiedCount: number;
  flaggedCount: number;
}

export function getSmeRows(): SmeRow[] {
  return listSmes().map((sme) => {
    const sources = getEffectiveDataSources(sme.id);
    const sourcesConnected = sources.filter((s) => s.status === "connected").length;
    const progress = computeProgress(sme.id);
    const results = runVerification(sme.id);
    const summary = summarize(results);
    const passport = getStoredPassport(sme.id);

    return {
      sme,
      connectionStatus: progress.isComplete ? "connected" : "incomplete",
      sourcesConnected,
      sourcesTotal: sources.length,
      passportStatus: passport ? "generated" : "pending",
      sharedWithCount: getSharedLenderIds(sme.id).size,
      verifiedCount: summary.verified,
      flaggedCount: summary.flagged,
    };
  });
}

export interface PlatformOverview {
  totalSmes: number;
  smesConnected: number;
  totalVerified: number;
  totalFlagged: number;
  totalUnconfirmed: number;
  registeredLenders: number;
  passportsGenerated: number;
  passportsShared: number;
  pendingVerificationRequests: number;
}

export function getPlatformOverview(): PlatformOverview {
  const rows = getSmeRows();
  const allResults: VerificationResult[] = listSmes().flatMap((sme) => runVerification(sme.id));
  const summary = summarize(allResults);

  return {
    totalSmes: rows.length,
    smesConnected: rows.filter((r) => r.sourcesConnected > 0).length,
    totalVerified: summary.verified,
    totalFlagged: summary.flagged,
    totalUnconfirmed: summary.unconfirmed,
    registeredLenders: (lendersData as unknown[]).length,
    passportsGenerated: rows.filter((r) => r.passportStatus === "generated").length,
    passportsShared: rows.reduce((sum, r) => sum + r.sharedWithCount, 0),
    pendingVerificationRequests: summary.flagged + summary.unconfirmed,
  };
}

export interface TaggedVerificationResult extends VerificationResult {
  smeId: string;
  businessName: string;
}

export function getAllVerificationRecords(): TaggedVerificationResult[] {
  return listSmes().flatMap((sme) =>
    runVerification(sme.id).map((r) => ({ ...r, smeId: sme.id, businessName: sme.business_name }))
  );
}
