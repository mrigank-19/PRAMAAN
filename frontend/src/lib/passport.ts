// Digital Business Passport: a tamper-check hash over the verified record
// set + score, stored locally for the demo (a real backend stores this in
// the `passports` table — see database/schema.sql).

export interface Passport {
  sme_id: string;
  passport_hash: string;
  verification_level: string;
  issued_at: string;
  net_score: number;
}

async function sha256Hex(message: string): Promise<string> {
  const bytes = new TextEncoder().encode(message);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function storageKey(smeId: string): string {
  return `cb_passport_${smeId}`;
}

export function getStoredPassport(smeId: string): Passport | null {
  const raw = localStorage.getItem(storageKey(smeId));
  return raw ? (JSON.parse(raw) as Passport) : null;
}

export async function generatePassport(
  smeId: string,
  netScore: number,
  verifiedCount: number
): Promise<Passport> {
  const payload = JSON.stringify({ smeId, netScore, verifiedCount, ts: Date.now() });
  const hash = await sha256Hex(payload);
  const passport: Passport = {
    sme_id: smeId,
    passport_hash: hash,
    verification_level: `Confirmed by ${verifiedCount} verified record${verifiedCount === 1 ? "" : "s"}`,
    issued_at: new Date().toISOString(),
    net_score: netScore,
  };
  localStorage.setItem(storageKey(smeId), JSON.stringify(passport));
  return passport;
}
