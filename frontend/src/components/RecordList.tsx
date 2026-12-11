import { useMemo, useState } from "react";
import { VerificationResult, VerificationStatus } from "../lib/verification";

const COLOR: Record<VerificationStatus, string> = {
  verified: "#6fcf97",
  flagged: "#ef5b5b",
  unconfirmed: "#f2c94c",
};
const LABEL: Record<VerificationStatus, string> = {
  verified: "Verified",
  flagged: "Flagged",
  unconfirmed: "Unconfirmed",
};
const PAGE = 20;

/**
 * Long histories mean hundreds of records, so show the ones that need attention first
 * (flagged, then unconfirmed) and reveal the verified ones a page at a time.
 */
export default function RecordList({ results, compact = false }: { results: VerificationResult[]; compact?: boolean }) {
  const [shown, setShown] = useState(PAGE);
  const sorted = useMemo(() => {
    const rank: Record<VerificationStatus, number> = { flagged: 0, unconfirmed: 1, verified: 2 };
    // Within a status, the most serious kinds of finding go first (money loops, then fake or duplicate invoices).
    const kind: Record<string, number> = { bank: 0, invoices: 1, utility: 2, gst: 3 };
    return [...results].sort(
      (a, b) => rank[a.status] - rank[b.status] || (kind[a.sourceType] ?? 4) - (kind[b.sourceType] ?? 4),
    );
  }, [results]);
  const visible = sorted.slice(0, shown);

  if (sorted.length === 0) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: compact ? 8 : 10 }}>
      {visible.map((r, i) => (
        <div
          key={i}
          className={compact ? undefined : "cb-card"}
          style={{ borderLeft: `3px solid ${COLOR[r.status]}`, paddingLeft: compact ? 10 : undefined }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span className="cb-badge" style={{ textTransform: "uppercase", marginBottom: 0 }}>{r.sourceType}</span>
            <span style={{ color: COLOR[r.status], fontSize: "0.85rem", fontWeight: 600 }}>{LABEL[r.status]}</span>
          </div>
          <p style={{ margin: 0 }}>{r.detail}</p>
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ color: "var(--cb-text-dim)", fontSize: "0.85rem" }}>
          Showing {visible.length} of {sorted.length}
        </span>
        {shown < sorted.length && (
          <>
            <button className="cb-btn" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, sorted.length - shown)} more</button>
            <button className="cb-btn-link" onClick={() => setShown(sorted.length)}>Show all</button>
          </>
        )}
      </div>
    </div>
  );
}
