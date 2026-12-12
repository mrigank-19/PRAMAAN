import { api, API_BASE, getToken } from "./api";
import { Passport } from "./passport";

export interface PassportCard {
  holder: { fullName: string | null; identityVerified: boolean; panMasked: string | null };
  business: {
    name: string | null;
    industry: string | null;
    gstin: string | null;
    address: string | null;
    since: number | null;
    yearsInOperation: number | null;
  };
  progress: { completed: number; total: number; isComplete: boolean };
  score: { excluded: boolean; netScore: number | null; band: string | null };
  passport: (Passport & { validUntil: string }) | null;
  metrics: {
    annualInflow: number | null;
    avgMonthlyInflow: number | null;
    receivableDays: number | null;
    topBuyerSharePct: number | null;
    gstOnTimePct: number | null;
    monthsOfData: number | null;
  };
}

// ---- Client-side cache -------------------------------------------------------
// The passport is fetched once and reused while you move between tabs. It lives in memory only,
// so it is gone on reload, after PASSPORT_TTL_MS, and on logout (clearPassportCache).
const PASSPORT_TTL_MS = 5 * 60_000;

interface Cached {
  at: number;
  card: PassportCard;
  photo?: string | null; // object URL, owned by this cache
  photoDone: boolean;
}
let cached: Cached | null = null;
let inflight: Promise<PassportCard> | null = null;
let photoInflight: Promise<string | null> | null = null;
let epoch = 0; // bumps on clear so a late response can't repopulate a cleared cache

const fresh = () => cached !== null && Date.now() - cached.at < PASSPORT_TTL_MS;

/** The cached card if it is still fresh, else null. Never touches the network. */
export function peekPassportCard(): { card: PassportCard; photo: string | null; photoDone: boolean } | null {
  return fresh() && cached ? { card: cached.card, photo: cached.photo ?? null, photoDone: cached.photoDone } : null;
}

/** Drops the cached card and photo (logout, expired session, or after something changed the passport). */
export function clearPassportCache(): void {
  epoch += 1;
  if (cached?.photo) URL.revokeObjectURL(cached.photo);
  cached = null;
  inflight = null;
  photoInflight = null;
}

/** Cached unless `force`; concurrent callers share one request. */
export function fetchPassportCard(force = false): Promise<PassportCard> {
  if (!force && fresh() && cached) return Promise.resolve(cached.card);
  if (inflight) return inflight;
  const mine = epoch;
  const p = api<PassportCard>("/api/passport/card")
    .then((card) => {
      if (mine === epoch) {
        // keep an already-fetched photo if the identity is still verified
        const keep = cached?.photo && card.holder.identityVerified;
        if (cached?.photo && !keep) URL.revokeObjectURL(cached.photo);
        cached = { at: Date.now(), card, photo: keep ? cached!.photo : undefined, photoDone: Boolean(keep) };
      }
      return card;
    })
    .finally(() => {
      if (inflight === p) inflight = null;
    });
  inflight = p;
  return p;
}

/**
 * Simulated DigiLocker photo, kept in memory only (never saved to disk) alongside the cached card.
 * Returns an object URL owned by the cache: do not revoke it.
 */
export function fetchIdentityPhotoCached(): Promise<string | null> {
  if (cached?.photoDone) return Promise.resolve(cached.photo ?? null);
  if (photoInflight) return photoInflight;
  const mine = epoch;
  const p = fetchIdentityPhoto()
    .then((url) => {
      if (mine !== epoch) {
        if (url) URL.revokeObjectURL(url);
        return null;
      }
      if (cached) {
        cached.photo = url;
        cached.photoDone = true;
      }
      return url;
    })
    .finally(() => {
      if (photoInflight === p) photoInflight = null;
    });
  photoInflight = p;
  return p;
}

/**
 * Simulated DigiLocker photo. Fetched fresh each time and shown from memory only:
 * it is never saved by the app. Returns an object URL; call URL.revokeObjectURL when done.
 */
export async function fetchIdentityPhoto(): Promise<string | null> {
  const token = getToken("sme");
  try {
    const res = await fetch(`${API_BASE}/api/identity/photo`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: "no-store",
    });
    if (!res.ok) return null;
    return URL.createObjectURL(await res.blob());
  } catch {
    return null;
  }
}
