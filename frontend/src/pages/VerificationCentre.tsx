import AppShell from "../components/AppShell";
import { getDemoSmeId } from "../lib/demoSme";
import { listSmes, runVerification, summarize, VerificationStatus } from "../lib/verification";

const STATUS_COLOR: Record<VerificationStatus, string> = {
  verified: "#6fcf97",
  flagged: "#ef5b5b",
  unconfirmed: "#f2c94c",
};

const STATUS_LABEL: Record<VerificationStatus, string> = {
  verified: "Verified",
  flagged: "Flagged",
  unconfirmed: "Unconfirmed",
};

export default function VerificationCentre() {
  const smeId = getDemoSmeId();
  const sme = listSmes().find((s) => s.id === smeId);
  const results = runVerification(smeId);
  const summary = summarize(results);

  return (
    <AppShell>
      <h1>Verification Centre</h1>
      <p style={{ color: "var(--cb-text-dim)" }}>
        Cross-source verification for <strong>{sme?.business_name}</strong>. All data is
        synthetic. Most checks run automatically; only exceptions need human review.
      </p>

      <div className="cb-grid-3" style={{ margin: "20px 0" }}>
        <div className="cb-card">
          <div style={{ fontSize: "1.8rem", fontWeight: 700, color: STATUS_COLOR.verified }}>
            {summary.verified}
          </div>
          <div style={{ color: "var(--cb-text-dim)" }}>Verified records</div>
        </div>
        <div className="cb-card">
          <div style={{ fontSize: "1.8rem", fontWeight: 700, color: STATUS_COLOR.flagged }}>
            {summary.flagged}
          </div>
          <div style={{ color: "var(--cb-text-dim)" }}>Flagged / pending records</div>
        </div>
        <div className="cb-card">
          <div style={{ fontSize: "1.8rem", fontWeight: 700, color: STATUS_COLOR.unconfirmed }}>
            {summary.unconfirmed}
          </div>
          <div style={{ color: "var(--cb-text-dim)" }}>Unconfirmed records</div>
        </div>
      </div>

      {results.length === 0 ? (
        <p>No records to verify yet — connect data sources first.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {results.map((r, i) => (
            <div key={i} className="cb-card" style={{ borderLeft: `3px solid ${STATUS_COLOR[r.status]}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span className="cb-badge" style={{ textTransform: "uppercase" }}>
                  {r.sourceType}
                </span>
                <span style={{ color: STATUS_COLOR[r.status], fontSize: "0.85rem", fontWeight: 600 }}>
                  {STATUS_LABEL[r.status]}
                </span>
              </div>
              <p style={{ margin: 0 }}>{r.detail}</p>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
