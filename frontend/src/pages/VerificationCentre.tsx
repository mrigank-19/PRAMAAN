import AppShell from "../components/AppShell";
import { fetchVerification, VerificationStatus } from "../lib/verification";
import { useAsync } from "../lib/useAsync";
import RecordList from "../components/RecordList";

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
  const verification = useAsync(fetchVerification, []);
  const results = verification.data?.results ?? [];
  const summary = verification.data?.summary ?? { verified: 0, flagged: 0, unconfirmed: 0 };

  return (
    <AppShell>
      <h1>Verification Centre</h1>
      <p style={{ color: "var(--cb-text-dim)" }}>
        Cross-source verification of your connected records. Most checks run automatically; only
        exceptions need human review.
      </p>
      {verification.loading && <p>Running checks...</p>}
      {verification.error && <div className="cb-error">{verification.error}</div>}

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

      {!verification.loading && !verification.error && results.length === 0 ? (
        <p>No records to verify yet — connect data sources first.</p>
      ) : (
        <RecordList results={results} />
      )}
    </AppShell>
  );
}
