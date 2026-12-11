import { api, API_BASE } from "./api";

export interface Passport {
  id: string;
  passportHash: string;
  verificationLevel: string;
  netScore: number;
  issuedAt: string;
  chainStatus: "not_anchored" | "pending" | "anchored" | "failed";
  chainTx: string | null;
  chainAnchoredAt: string | null;
  chainError: string | null;
  chainEnabled: boolean;
  chainNetwork: string;
  chainExplorerUrl: string | null;
}

export const fetchPassport = async (): Promise<Passport | null> =>
  (await api<{ passport: Passport | null }>("/api/passport")).passport;

export const generatePassport = () => api<Passport>("/api/passport", { method: "POST" });

export const retryAnchor = () => api<Passport>("/api/passport/anchor", { method: "POST" });

export interface Verification {
  found: boolean;
  status: "NOT_FOUND" | "TAMPERED" | "VERIFIED_ON_CHAIN" | "ANCHORING" | "INTACT_NOT_ANCHORED";
  message: string;
  passportId?: string;
  businessName?: string;
  netScore?: number;
  verificationLevel?: string;
  issuedAt?: string;
  fingerprint?: string;
  recordIntact?: boolean;
  chain?: {
    enabled: boolean;
    network: string;
    status: string;
    txHash: string | null;
    explorerUrl: string | null;
    anchoredAt: string | null;
    matchesChain: boolean | null;
    onChainFingerprint?: string | null;
    error?: string;
  };
}

/** Public: a lender can check a passport without signing in, so this does not use the signed-in api() helper. */
export async function verifyPassport(id: string): Promise<Verification> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/verify/${encodeURIComponent(id.trim())}`);
  } catch {
    throw new Error("Couldn't reach the CredBridge backend. Make sure it is running.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message ?? "Could not verify this passport");
  return body as Verification;
}
