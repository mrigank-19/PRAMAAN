import AppShell from "../components/AppShell";
import { fetchScore } from "../lib/scoring";
import { useAsync } from "../lib/useAsync";

export default function CreditProfile() {
  const score = useAsync(fetchScore, []);
  const state = score.loading
    ? ({ status: "loading" } as const)
    : score.error || !score.data
    ? ({ status: "error", message: score.error ?? "Couldn't load the score." } as const)
    : ({ status: "ready", result: score.data } as const);

  return (
    <AppShell>
      <h1>Credit Profile</h1>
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
