import RecordList from "../../components/RecordList";
import { Link, useParams } from "react-router-dom";
import { fetchSmeDetail } from "../../lib/adminData";
import type { VerificationResult } from "../../lib/verification";
import { useAsync } from "../../lib/useAsync";

const STATUS_COLOR: Record<VerificationResult["status"], string> = {
  verified: "var(--cb-accent)",
  flagged: "#e05c5c",
  unconfirmed: "#d8a23c",
};

export default function AdminSmeDetail() {
  const { id } = useParams<{ id: string }>();
  const detail = useAsync(() => fetchSmeDetail(id ?? ""), [id]);
  const sme = detail.data;

  if (detail.loading) return <p>Loading...</p>;
  if (detail.error || !sme) {
    return (
      <div>
        <div className="cb-error">{detail.error ?? "SME not found."}</div>
        <Link to="/admin/smes">Back to SME Management</Link>
      </div>
    );
  }

  const score = sme.score;
  const scoreError = sme.scoreError;
  const results = sme.verification;
  const sources = sme.dataSources;

  return (
    <div>
      <Link to="/admin/smes" className="cb-muted">
        ← Back to SME Management
      </Link>
      <h1 style={{ marginTop: "0.5rem" }}>{sme.businessName}</h1>
      <p className="cb-muted">
        {sme.industry ?? "industry not set"}{sme.personaType ? ` · ${sme.personaType}` : ""}
      </p>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "1rem",
          margin: "1.5rem 0",
        }}
      >
        <div className="cb-card">
          <div className="cb-muted" style={{ fontSize: "0.85rem" }}>
            Credit score
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700 }}>
            {scoreError ? "—" : score?.excluded ? "Excluded" : score?.net_score}
          </div>
        </div>
        <div className="cb-card">
          <div className="cb-muted" style={{ fontSize: "0.85rem" }}>
            Passport
          </div>
          <div style={{ fontSize: "1.3rem", fontWeight: 700 }}>{sme.passportGenerated ? "Generated" : "Pending"}</div>
        </div>
        <div className="cb-card">
          <div className="cb-muted" style={{ fontSize: "0.85rem" }}>
            Shared with
          </div>
          <div style={{ fontSize: "1.3rem", fontWeight: 700 }}>{sme.sharedWithCount} lender(s)</div>
        </div>
        <div className="cb-card">
          <div className="cb-muted" style={{ fontSize: "0.85rem" }}>
            Verification
          </div>
          <div style={{ fontSize: "1.3rem", fontWeight: 700 }}>
            {sme.verified} verified / {sme.flagged} flagged
          </div>
        </div>
      </div>

      {scoreError && <p className="cb-error">{scoreError}</p>}
      {score?.excluded && (
        <div className="cb-card" style={{ borderLeft: "4px solid #e05c5c", marginBottom: "1.5rem" }}>
          <strong>Excluded from scoring</strong>
          <p style={{ margin: "0.4rem 0 0" }}>{score.exclusion_reason}</p>
        </div>
      )}

      <h2>Data sources</h2>
      <div className="cb-card" style={{ marginBottom: "1.5rem" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--cb-border)" }}>
              <th style={{ padding: "0.5rem" }}>Source</th>
              <th style={{ padding: "0.5rem" }}>Status</th>
              <th style={{ padding: "0.5rem" }}>Connected at</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((s) => (
              <tr key={s.sourceType}>
                <td style={{ padding: "0.5rem", textTransform: "capitalize" }}>{s.sourceType}</td>
                <td style={{ padding: "0.5rem", textTransform: "capitalize" }}>{s.status.replace("_", " ")}</td>
                <td style={{ padding: "0.5rem" }}>
                  {s.connectedAt ? new Date(s.connectedAt).toLocaleDateString() : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Verification records</h2>
      <RecordList results={results} />
    </div>
  );
}
