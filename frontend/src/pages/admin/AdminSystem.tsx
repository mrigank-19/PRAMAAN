import { fetchSystem } from "../../lib/adminAnalytics";
import { useAsync } from "../../lib/useAsync";

function Status({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) {
  return (
    <div className="cb-card">
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 10, height: 10, borderRadius: 99, background: ok ? "#6fcf97" : "#ef5b5b", display: "inline-block" }} />
        <strong>{label}</strong>
      </div>
      <div className="cb-muted" style={{ marginTop: 6 }}>{detail ?? (ok ? "Running" : "Not responding")}</div>
    </div>
  );
}

export default function AdminSystem() {
  const state = useAsync(fetchSystem, []);
  const s = state.data;
  return (
    <div>
      <h1>System Health</h1>
      <p className="cb-muted">Is every part of the platform up. Reload the page to check again.</p>
      {state.loading && <p>Checking...</p>}
      {state.error && <div className="cb-error">{state.error}</div>}
      {s && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1rem", marginTop: 16 }}>
          <Status ok={s.backend.ok} label="Backend API" />
          <Status ok={s.database.ok} label="Database" detail={s.database.ok ? `Responding in ${s.database.latencyMs} ms` : undefined} />
          <Status ok={s.scoring.ok} label="Scoring service" />
          <Status
            ok={s.chain.enabled ? s.chain.ok : true}
            label="Blockchain"
            detail={
              s.chain.enabled
                ? `${s.chain.network}${s.chain.latestBlock != null ? `, block ${s.chain.latestBlock}` : ""}. Anchored ${s.chain.passportsAnchored}, waiting ${s.chain.passportsPending}, failed ${s.chain.passportsFailed}.`
                : "Not switched on in this environment"
            }
          />
        </div>
      )}
    </div>
  );
}
