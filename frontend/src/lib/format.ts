/** ₹ amounts the way Indian lenders write them: lakh and crore. */
export function inr(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export const pct = (n: number) => `${n.toFixed(1)}%`;

/** Parses a Postgres timestamp as text ("2026-12-12 05:30:00.123+05:30" or "...+00") or a plain date. */
export function parseTs(s: string | null | undefined): Date | null {
  if (!s) return null;
  const iso = s.length <= 10 ? s + "T00:00:00" : s.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00");
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}
