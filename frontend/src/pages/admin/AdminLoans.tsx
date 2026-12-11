import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchLoans, LoanRow } from "../../lib/adminAnalytics";
import { inr } from "../../lib/format";
import { errorMessage } from "../../lib/useAsync";

const STATUSES = ["all", "applied", "approved", "disbursed", "rejected", "closed", "defaulted"] as const;
const PAGE = 25;

// Lenders decide on their own systems; we only show where each application stands.
const LABEL: Record<LoanRow["status"], string> = {
  applied: "Sent to lender",
  approved: "Approved by lender",
  rejected: "Declined by lender",
  disbursed: "Paid out",
  closed: "Closed",
  defaulted: "Defaulted",
};

const COLOR: Record<LoanRow["status"], string> = {
  applied: "#f2c94c",
  approved: "#56ccf2",
  rejected: "#9b9b9b",
  disbursed: "#6fcf97",
  closed: "#9b9b9b",
  defaulted: "#ef5b5b",
};

export default function AdminLoans() {
  const [params] = useSearchParams();
  const fromUrl = params.get("status") as (typeof STATUSES)[number] | null;
  const [status, setStatus] = useState<(typeof STATUSES)[number]>(fromUrl && STATUSES.includes(fromUrl) ? fromUrl : "applied");
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<{ total: number; rows: LoanRow[] } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      setData(await fetchLoans(status, PAGE, offset));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [status, offset]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;

  return (
    <div>
      <h1>Loan Applications</h1>
      <p className="cb-muted">
        When a business applies, we send its passport and verified data to the lender it chose. The lender decides on its own systems; here we only track where each application stands.
      </p>
      {error && <div className="cb-error">{error}</div>}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "1rem 0" }}>
        {STATUSES.map((s) => (
          <button
            key={s}
            className="cb-btn"
            style={{
              background: status === s ? "var(--cb-accent)" : undefined,
              borderColor: status === s ? "var(--cb-accent)" : undefined,
            }}
            onClick={() => {
              setStatus(s);
              setOffset(0);
            }}
          >
            {s === "all" ? "All" : LABEL[s]}
          </button>
        ))}
      </div>

      <div className="cb-card" style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }} data-testid="loan-table">
          <thead>
            <tr className="cb-muted" style={{ textAlign: "left", fontSize: "0.85rem" }}>
              <th>Borrower</th><th>Lender</th><th>Industry</th><th>Score</th><th>Amount</th><th>Rate</th><th>Status</th><th>Applied</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} style={{ borderTop: "1px solid var(--cb-border)" }}>
                <td>
                  {l.borrowerName}
                  {l.synthetic && <span className="cb-muted" style={{ fontSize: "0.75rem" }}> (demo)</span>}
                </td>
                <td>{l.lenderName}</td>
                <td style={{ textTransform: "capitalize" }}>{l.industry}</td>
                <td>{l.scoreAtApplication ?? "-"}</td>
                <td>{inr(l.amountRequested)}</td>
                <td>{l.interestRate != null ? `${l.interestRate}%` : "-"}</td>
                <td>
                  <span style={{ color: COLOR[l.status], fontWeight: 600 }}>{LABEL[l.status]}</span>
                  {l.status === "disbursed" && l.daysPastDue > 0 && (
                    <span className="cb-muted" style={{ fontSize: "0.8rem" }}> · {l.daysPastDue}d late</span>
                  )}
                </td>
                <td>{l.appliedAt.slice(0, 10)}</td>
              </tr>
            ))}
            {data && rows.length === 0 && (
              <tr><td colSpan={8} className="cb-muted" style={{ padding: 16 }}>Nothing in this list.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
        <span className="cb-muted">
          {total === 0 ? "0" : `${offset + 1} to ${Math.min(offset + PAGE, total)}`} of {total}
        </span>
        <button className="cb-btn" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</button>
        <button className="cb-btn" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>Next</button>
      </div>
    </div>
  );
}
