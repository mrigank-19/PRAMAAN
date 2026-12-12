import { useMemo, useState } from "react";
import { VerificationResult, VerificationStatus } from "../../lib/verification";
import { Chip } from "./ui";

const TONE: Record<VerificationStatus, "ok" | "bad" | "warn"> = { verified: "ok", flagged: "bad", unconfirmed: "warn" };
const LABEL: Record<VerificationStatus, string> = { verified: "Verified", flagged: "Flagged", unconfirmed: "Unconfirmed" };
const EDGE: Record<VerificationStatus, string> = { verified: "border-l-ok", flagged: "border-l-bad", unconfirmed: "border-l-warn" };
const PAGE = 20;

export const SOURCE_NAME: Record<string, string> = {
  bank: "Bank account",
  gst: "GST filings",
  invoices: "Invoices",
  shipping: "Shipping",
  utility: "Utility bills",
  marketplace: "Marketplace",
  tally: "Tally",
};

/** Flagged first, then unconfirmed, then verified (a page at a time): long histories mean hundreds of records. */
export default function AdminRecordList({ results, compact = false }: { results: VerificationResult[]; compact?: boolean }) {
  const [shown, setShown] = useState(PAGE);
  const sorted = useMemo(() => {
    const rank: Record<VerificationStatus, number> = { flagged: 0, unconfirmed: 1, verified: 2 };
    const kind: Record<string, number> = { bank: 0, invoices: 1, utility: 2, gst: 3 };
    return [...results].sort((a, b) => rank[a.status] - rank[b.status] || (kind[a.sourceType] ?? 4) - (kind[b.sourceType] ?? 4));
  }, [results]);
  const visible = sorted.slice(0, shown);
  if (sorted.length === 0) return null;

  return (
    <div className="space-y-2" data-testid="record-list">
      {visible.map((r, i) => (
        <div key={i} className={`flex items-start justify-between gap-4 rounded-xl border border-line border-l-4 ${EDGE[r.status]} bg-white ${compact ? "px-3.5 py-2.5" : "px-4 py-3"}`}>
          <div className="min-w-0">
            <span className="block font-mono text-[10px] tracking-wider uppercase text-muted-strong mb-0.5">{SOURCE_NAME[r.sourceType] ?? r.sourceType}</span>
            <p className="text-sm text-ink">{r.detail}</p>
          </div>
          <Chip tone={TONE[r.status]}>{LABEL[r.status]}</Chip>
        </div>
      ))}
      <div className="flex items-center gap-3 pt-1 text-xs text-muted-strong">
        <span>
          Showing {visible.length} of {sorted.length}
        </span>
        {shown < sorted.length && (
          <>
            <button type="button" className="px-3 py-1.5 rounded-lg border border-line bg-white font-semibold hover:border-ink" onClick={() => setShown((n) => n + PAGE)}>
              Show {Math.min(PAGE, sorted.length - shown)} more
            </button>
            <button type="button" className="underline font-semibold" onClick={() => setShown(sorted.length)}>
              Show all
            </button>
          </>
        )}
      </div>
    </div>
  );
}
