import { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import { getDemoSmeId } from "../lib/demoSme";
import { listSmes } from "../lib/verification";
import { fetchScore, ScoreResult, ScoringServiceError } from "../lib/scoring";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; result: ScoreResult };

export default function CreditProfile() {
  const smeId = getDemoSmeId();
  const sme = listSmes().find((s) => s.id === smeId);
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    fetchScore(smeId)
      .then((result) => {
        if (!cancelled) setState({ status: "ready", result });
      })
      .catch((err) => {
        if (!cancelled) {
          setState({
            status: "error",
            message: err instanceof ScoringServiceError ? err.message : "Something went wrong fetching the score.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [smeId]);

  return (
    <AppShell>
      <h1>Credit Profile</h1>
      <p style={{ color: "var(--cb-text-dim)" }}>
        Viewing demo data for <strong>{sme?.business_name}</strong>.
      </p>

      {state.status === "loading" && <p>Loading score...</p>}

      {state.status === "error" && (
        <div className="cb-card" style={{ borderLeft: "3px solid var(--cb-danger)" }}>
          <strong>Couldn't load the score</strong>
          <p style={{ marginBottom: 0 }}>{state.message}</p>
        </div>
      )}

      {state.status === "ready" && state.result.excluded && (
        <div className="cb-card" style={{ borderLeft: "3px solid var(--cb-danger)" }}>
          <strong style={{ color: "var(--cb-danger)" }}>Excluded from scoring</strong>
          <p>{state.result.exclusion_reason}</p>
        </div>
      )}

      {state.status === "ready" && !state.result.excluded && (
        <>
          <div className="cb-grid-3" style={{ margin: "20px 0" }}>
            <div className="cb-card">
              <div style={{ fontSize: "1.8rem", fontWeight: 700 }}>{state.result.base_score}</div>
              <div style={{ color: "var(--cb-text-dim)" }}>Base score</div>
            </div>
            <div className="cb-card">
              <div
                style={{
                  fontSize: "1.8rem",
                  fontWeight: 700,
                  color: state.result.macro_adjustment >= 0 ? "#6fcf97" : "#ef5b5b",
                }}
              >
                {state.result.macro_adjustment >= 0 ? "+" : ""}
                {state.result.macro_adjustment}
              </div>
              <div style={{ color: "var(--cb-text-dim)" }}>Macro adjustment</div>
            </div>
            <div className="cb-card">
              <div style={{ fontSize: "1.8rem", fontWeight: 700, color: "var(--cb-accent)" }}>
                {state.result.net_score}
              </div>
              <div style={{ color: "var(--cb-text-dim)" }}>Net score</div>
            </div>
          </div>

          <h2>Why this score</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
            {state.result.reasons.map((r, i) => (
              <div
                key={i}
                className="cb-card"
                style={{ borderLeft: `3px solid ${r.contribution >= 0 ? "#6fcf97" : "#ef5b5b"}` }}
              >
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>{r.factor}</strong>
                  <span style={{ color: r.contribution >= 0 ? "#6fcf97" : "#ef5b5b" }}>
                    {r.contribution >= 0 ? "+" : ""}
                    {r.contribution}
                  </span>
                </div>
                <p style={{ margin: 0 }}>{r.detail}</p>
              </div>
            ))}
          </div>

          <h2>Macro adjustment</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {state.result.macro_reasons.map((r, i) => (
              <div key={i} className="cb-card">
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>{r.label}</strong>
                  <span>{r.points >= 0 ? "+" : ""}{r.points}</span>
                </div>
                <p style={{ margin: 0, color: "var(--cb-text-dim)" }}>{r.note}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </AppShell>
  );
}
