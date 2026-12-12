import { api, SESSION_ENDED_EVENT } from "./api";
import { clearPassportCache } from "./passportCard";
import { clearPageCache } from "./pageCache";

/** Small summary for the top bar (band chip + business name). Cached for a minute. */
export interface ShellInfo {
  businessName: string | null;
  band: string | null;
  excluded: boolean;
}

let cached: { at: number; value: Promise<ShellInfo> } | null = null;

/** Drops the top-bar summary and the cached passport: call after anything that changes the score or passport. */
export function clearShellInfo() {
  cached = null;
  clearPassportCache();
  clearPageCache();
}

// Whatever ends the session (logout, idle, 401) also forgets everything cached for that user.
window.addEventListener(SESSION_ENDED_EVENT, clearShellInfo);

export function fetchShellInfo(): Promise<ShellInfo> {
  if (cached && Date.now() - cached.at < 60_000) return cached.value;
  const value = (async () => {
    const [business, progress] = await Promise.all([
      api<{ details: { businessName: string } | null }>("/api/business"),
      api<{ isComplete: boolean }>("/api/progress"),
    ]);
    let band: string | null = null;
    let excluded = false;
    if (progress.isComplete) {
      const s = await api<{ band: string | null; excluded: boolean }>("/api/score");
      band = s.band;
      excluded = s.excluded;
    }
    return { businessName: business.details?.businessName ?? null, band, excluded };
  })();
  value.catch(() => {
    cached = null;
  });
  cached = { at: Date.now(), value };
  return value;
}

export const SHELL_REFRESH_EVENT = "pm:shell-refresh";

/** Drops the cache and tells the top bar to fetch again (e.g. after a source connects and the band appears). */
export function refreshShellInfo() {
  clearShellInfo();
  window.dispatchEvent(new Event(SHELL_REFRESH_EVENT));
}
