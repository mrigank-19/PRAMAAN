/** ₹ amounts the way Indian lenders write them: lakh and crore. */
export function inr(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export const pct = (n: number) => `${n.toFixed(1)}%`;
