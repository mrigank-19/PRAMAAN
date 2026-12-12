import AppShell from "../components/AppShell";
import { fetchScore } from "../lib/scoring";
import { useAsync } from "../lib/useAsync";

const BANDS = [
  { name: "Building", from: 0, to: 50 },
  { name: "Fair", from: 50, to: 65 },
  { name: "Good", from: 65, to: 80 },
  { name: "Excellent", from: 80, to: 100 },
];

// Owners see their score and band only. How the score is calculated is proprietary (admin panel only).
export default function CreditProfile() {
  const score = useAsync(fetchScore, []);
  const s = score.data;

  return (
    <AppShell>
      <h1>Credit Profile</h1>
      {score.loading && <p>Loading score...</p>}

      {!score.loading && (score.error || !s) && (
        <div className="cb-card" style={{ borderLeft: "3px solid var(--cb-danger)" }}>
          <strong>Couldn't load the score</strong>
          <p style={{ marginBottom: 0 }}>{score.error ?? "Couldn't load the score."}</p>
        </div>
      )}

      {s?.excluded && (
        <div className="cb-card" style={{ borderLeft: "3px solid var(--cb-danger)" }}>
          <strong style={{ color: "var(--cb-danger)" }}>Score on hold</strong>
          <p style={{ marginBottom: 0 }}>{s.message}</p>
        </div>
      )}

      {s && !s.excluded && s.net_score != null && (
        <div className="cb-card" style={{ margin: "20px 0" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
            <span data-testid="net-score" style={{ fontSize: "2.6rem", fontWeight: 700, color: "var(--cb-accent)" }}>{s.net_score}</span>
            <span style={{ color: "var(--cb-text-dim)" }}>out of 100</span>
            <span className="cb-badge" data-testid="score-band">{s.band}</span>
          </div>
          <div style={{ position: "relative", display: "flex", gap: 4, margin: "18px 0 6px" }}>
            {BANDS.map((b) => (
              <div key={b.name} style={{ flex: b.to - b.from }}>
                <div style={{ height: 8, borderRadius: 4, background: b.name === s.band ? "var(--cb-accent)" : "var(--cb-border)" }} />
                <div style={{ fontSize: 12, color: "var(--cb-text-dim)", marginTop: 4 }}>{b.name}</div>
              </div>
            ))}
          </div>
          <p style={{ color: "var(--cb-text-dim)", marginBottom: 0 }}>
            Your score is based on your verified business records and is calculated with CredBridge's own credit model.
            Lenders you share your passport with see this score and your verification summary.
          </p>
        </div>
      )}
    </AppShell>
  );
}
