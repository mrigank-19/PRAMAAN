import { AdminPage } from "../../components/admin/AdminFrame";
import { useCached } from "../../lib/pageCache";
import { Card, Chip, ErrorBox, Mono, Table } from "../../components/admin/ui";
import { Connector, fetchSystem } from "../../lib/adminAnalytics";
import { parseTs } from "../../lib/format";
import { useAsync } from "../../lib/useAsync";

function ago(s: string | null): string {
  const d = parseTs(s);
  if (!d) return "never";
  const sec = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.round(sec / 60)} min ago`;
  if (sec < 86400) return `${Math.round(sec / 3600)} h ago`;
  return `${Math.round(sec / 86400)} d ago`;
}

const clock = (s: string) => {
  const d = parseTs(s);
  return d ? d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }) : "—";
};

function Health({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <Card className="!p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{label}</span>
        <Chip tone={ok ? "ok" : "bad"}>{ok ? "Running" : "Not responding"}</Chip>
      </div>
      <p className="text-xs text-muted-strong mt-2">{detail}</p>
    </Card>
  );
}

function ConnectorCard({ c }: { c: Connector }) {
  const isChain = c.id === "chain";
  const head =
    c.status === "off"
      ? { tone: "neutral" as const, text: "Not switched on" }
      : c.status === "down"
        ? { tone: "bad" as const, text: "Not responding" }
        : c.status === "degraded"
          ? { tone: "warn" as const, text: `Degraded · ${c.uptimePct}%` }
          : isChain
            ? { tone: "ok" as const, text: `Synced${c.latestBlock != null ? ` · Block #${c.latestBlock.toLocaleString("en-IN")}` : ""}` }
            : { tone: "ok" as const, text: `Active · ${c.uptimePct?.toFixed(1)}% Uptime` };
  return (
    <Card className="!p-5" testId={`connector-${c.id}`}>
      <h3 className="font-display text-lg font-bold mb-3">{c.name}</h3>
      <Chip tone={head.tone}>{head.text}</Chip>
      <div className="mt-4 text-sm text-muted-strong space-y-1">
        {!isChain && (
          <p>
            Latency: <span className="font-mono text-ink">{c.latencyMs}ms</span> · Success rate: <span className="font-mono text-ink">{c.successPct?.toFixed(1)}%</span>
          </p>
        )}
        {isChain && c.status !== "off" && c.network && <p>Network: <span className="font-mono text-ink">{c.network}</span></p>}
        <p>
          Last sync: {ago(c.lastSync)} · <span className="text-ink font-semibold">{c.connections.toLocaleString("en-IN")}</span> {c.what}
        </p>
      </div>
    </Card>
  );
}

export default function AdminSystem() {
  const state = useCached("admin-system", fetchSystem);
  const s = state.data;
  return (
    <AdminPage title="Data Connectors & API Gateway." subtitle="Platform health, connector status and recent API traffic. Reload the page to check again.">
      {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
      {state.loading && <div className="h-40 rounded-2xl bg-white/60 animate-pulse" />}
      {s && (
        <>
          <Mono className="mb-3">PLATFORM HEALTH</Mono>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
            <Health ok={s.backend.ok} label="Backend API" detail="Serving requests" />
            <Health ok={s.database.ok} label="Database" detail={s.database.ok ? `Responding in ${s.database.latencyMs} ms` : "No response"} />
            <Health ok={s.scoring.ok} label="Scoring service" detail={s.scoring.ok ? "Model loaded" : "No response"} />
            <Health
              ok={s.chain.enabled ? s.chain.ok : true}
              label="Blockchain"
              detail={
                s.chain.enabled
                  ? `${s.chain.network}${s.chain.latestBlock != null ? `, block ${s.chain.latestBlock}` : ""}. Anchored ${s.chain.passportsAnchored}, waiting ${s.chain.passportsPending}, failed ${s.chain.passportsFailed}.`
                  : "Not switched on in this environment"
              }
            />
          </div>

          <Mono className="mb-3">DATA CONNECTORS</Mono>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-8" data-testid="connectors">
            {s.connectors.map((c) => (
              <ConnectorCard key={c.id} c={c} />
            ))}
          </div>

          <section className="bg-white rounded-2xl border border-line p-5" data-testid="api-log">
            <h2 className="font-display text-lg font-bold mb-4">Recent API Transaction &amp; Error Logs</h2>
            <Table head={["Timestamp", "Connector", "Endpoint", "Payload / hash", "Status", "Response time"]}>
              {s.recentCalls.map((r, i) => (
                <tr key={i}>
                  <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">{clock(r.at)}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{r.connector}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{r.endpoint}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-muted-strong">{r.hash}</td>
                  <td className="px-4 py-2.5">
                    <Chip tone={r.status.startsWith("2") ? "ok" : "warn"}>{r.status}</Chip>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-right">{r.ms}ms</td>
                </tr>
              ))}
              {s.recentCalls.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-muted-strong">
                    No connector activity yet. It appears when a business connects or syncs a data source.
                  </td>
                </tr>
              )}
            </Table>
            <p className="text-xs text-muted mt-3">Connection counts and sync times come from the platform database. Uptime, latency and response times are illustrative for the demo.</p>
          </section>
        </>
      )}
    </AdminPage>
  );
}
