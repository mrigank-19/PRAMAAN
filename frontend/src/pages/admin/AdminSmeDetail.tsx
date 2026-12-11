import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { listSmes, runVerification, summarize, VerificationResult } from "../../lib/verification";
import { getEffectiveDataSources } from "../../lib/connectData";
import { getStoredPassport } from "../../lib/passport";
import { getSharedLenderIds } from "../../lib/sharing";
import { fetchScore, ScoreResult, ScoringServiceError } from "../../lib/scoring";

const STATUS_COLOR: Record<VerificationResult["status"], string> = {
  verified: "var(--cb-accent)",
  flagged: "#e05c5c",
  unconfirmed: "#d8a23c",
};

export default function AdminSmeDetail() {
  const { id } = useParams<{ id: string }>();
  const sme = listSmes().find((s) => s.id === id);

  const [score, setScore] = useState<ScoreResult | null>(null);
  const [scoreError, setScoreError] = useState("");
  const [loadingScore, setLoadingScore] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoadingScore(true);
    fetchScore(id)
      .then(setScore)
      .catch((e) => setScoreError(e instanceof ScoringServiceError ? e.message : "Failed to load score."))
      .finally(() => setLoadingScore(false));
  }, [id]);

  if (!sme || !id) {
    return (
      <div>
        <p>SME not found.</p>
        <Link to="/admin/smes">Back to SME Management</Link>
      </div>
    );
  }

  const sources = getEffectiveDataSources(id);
  const results = runVerification(id);
  const summary = summarize(results);
  const passport = getStoredPassport(id);
  const sharedCount = getSharedLenderIds(id).size;

  return (
    <div>
      <Link to="/admin/smes" className="cb-muted">
        ← Back to SME Management
      </Link>
      <h1 style={{ marginTop: "0.5rem" }}>{sme.business_name}</h1>
      <p className="cb-muted">
        {sme.industry} · {sme.persona_type}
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
            {loadingScore
              ? "Loading…"
              : scoreError
              ? "—"
              : score?.excluded
              ? "Excluded"
              : score?.net_score}
          </div>
        </div>
        <div className="cb-card">
          <div className="cb-muted" style={{ fontSize: "0.85rem" }}>
            Passport
          </div>
          <div style={{ fontSize: "1.3rem", fontWeight: 700 }}>{passport ? "Generated" : "Pending"}</div>
        </div>
        <div className="cb-card">
          <div className="cb-muted" style={{ fontSize: "0.85rem" }}>
            Shared with
          </div>
          <div style={{ fontSize: "1.3rem", fontWeight: 700 }}>{sharedCount} lender(s)</div>
        </div>
        <div className="cb-card">
          <div className="cb-muted" style={{ fontSize: "0.85rem" }}>
            Verification
          </div>
          <div style={{ fontSize: "1.3rem", fontWeight: 700 }}>
            {summary.verified} verified / {summary.flagged} flagged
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
              <tr key={s.id}>
                <td style={{ padding: "0.5rem", textTransform: "capitalize" }}>{s.source_type}</td>
                <td style={{ padding: "0.5rem", textTransform: "capitalize" }}>{s.status.replace("_", " ")}</td>
                <td style={{ padding: "0.5rem" }}>
                  {s.connected_at ? new Date(s.connected_at).toLocaleDateString() : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Verification records</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
        {results.map((r, i) => (
          <div key={i} className="cb-card" style={{ borderLeft: `4px solid ${STATUS_COLOR[r.status]}` }}>
            <div className="cb-muted" style={{ fontSize: "0.8rem" }}>
              {r.sourceType} · {r.status}
            </div>
            <p style={{ margin: "0.3rem 0 0" }}>{r.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
