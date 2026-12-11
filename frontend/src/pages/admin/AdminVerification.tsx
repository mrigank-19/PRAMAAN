import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { listSmes, runVerification, summarize, VerificationStatus } from "../../lib/verification";

const STATUS_COLOR: Record<VerificationStatus, string> = {
  verified: "var(--cb-accent)",
  flagged: "#e05c5c",
  unconfirmed: "#d8a23c",
};

export default function AdminVerification() {
  const [searchParams] = useSearchParams();
  const initialStatus = (searchParams.get("status") as VerificationStatus | null) ?? "all";
  const [filter, setFilter] = useState<VerificationStatus | "all">(initialStatus);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const perSme = useMemo(
    () =>
      listSmes().map((sme) => {
        const results = runVerification(sme.id);
        const summary = summarize(results);
        return { sme, results, summary };
      }),
    []
  );

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div>
      <h1>Data Verification</h1>
      <p className="cb-muted">Verification results by business. Click a business to see the individual records.</p>

      <div style={{ display: "flex", gap: "0.5rem", margin: "1rem 0" }}>
        {(["all", "verified", "flagged", "unconfirmed"] as const).map((s) => (
          <button
            key={s}
            className="cb-btn"
            style={{
              background: filter === s ? "var(--cb-accent)" : undefined,
              borderColor: filter === s ? "var(--cb-accent)" : undefined,
              textTransform: "capitalize",
            }}
            onClick={() => setFilter(s)}
          >
            {s}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {perSme.map(({ sme, results, summary }) => {
          const filteredResults = filter === "all" ? results : results.filter((r) => r.status === filter);
          if (filter !== "all" && filteredResults.length === 0) return null;
          const isOpen = expanded.has(sme.id);

          return (
            <div key={sme.id} className="cb-card">
              <button
                onClick={() => toggle(sme.id)}
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  background: "none",
                  border: "none",
                  color: "inherit",
                  font: "inherit",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <strong>{sme.business_name}</strong>
                <span className="cb-muted" style={{ fontSize: "0.85rem" }}>
                  {summary.verified} verified · {summary.flagged} flagged · {summary.unconfirmed} unconfirmed
                  {"  "}
                  {isOpen ? "▲" : "▼"}
                </span>
              </button>

              {isOpen && (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginTop: "0.9rem" }}>
                  {filteredResults.map((r, i) => (
                    <div
                      key={i}
                      style={{
                        borderLeft: `3px solid ${STATUS_COLOR[r.status]}`,
                        paddingLeft: "0.6rem",
                      }}
                    >
                      <div className="cb-muted" style={{ fontSize: "0.8rem" }}>
                        {r.sourceType} · {r.status}
                      </div>
                      <p style={{ margin: "0.2rem 0 0" }}>{r.detail}</p>
                    </div>
                  ))}
                  {filteredResults.length === 0 && (
                    <p className="cb-muted" style={{ margin: 0 }}>
                      No records match this filter for this business.
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
