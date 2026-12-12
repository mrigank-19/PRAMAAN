import { useEffect, useState } from "react";
import { useCached } from "../../lib/pageCache";
import { Link } from "react-router-dom";
import { AdminPage } from "../../components/admin/AdminFrame";
import { Chip, ErrorBox, Mono, Pager, Pills, Table, when } from "../../components/admin/ui";
import { passportNumber } from "../../components/passport/passportFormat";
import { AuditPage, AuditRow, ConsentPage, fetchAudit, fetchConsents, fetchSystem, SystemHealth } from "../../lib/adminAnalytics";
import { verifyPassport } from "../../lib/passport";
import { errorMessage } from "../../lib/useAsync";

const PAGE = 20;

const EVENT: Record<string, string> = {
  passport_issued: "Passport issued",
  passport_anchored: "Fingerprint anchored",
  passport_anchor_failed: "Anchor failed",
  passport_shared: "Consent granted",
  share_revoked: "Consent revoked",
  consent_updated: "Consent updated",
  consent_expired: "Consent expired",
  loan_applied: "Loan application",
  share_link_created: "Share link created",
  share_link_revoked: "Share link turned off",
  share_link_viewed: "Share link opened",
  source_connected: "Source connected",
  source_resynced: "Source resynced",
  document_uploaded: "Document uploaded",
  document_confirmed: "Document confirmed",
  document_edited: "Document edited",
  document_deleted: "Document removed",
  account_created: "Account created",
  admin_login: "Admin sign-in",
  admin_note: "Admin note",
  admin_escalated: "Forensic review",
  admin_proof_requested: "Proof requested",
};
const eventLabel = (a: string) => EVENT[a] ?? a.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Who/what the event is about, read from the audit detail text. */
function recipient(r: AuditRow): string {
  if (r.passportId) return passportNumber(r.passportId) ?? "—";
  if (!["passport_shared", "share_revoked", "consent_updated", "consent_expired", "loan_applied"].includes(r.action)) return "—";
  const m = r.detail?.match(/(?:with|for|to) (.+?)(?: \(| for ₹|$)/);
  return m ? m[1] : "—";
}

type Tone = "ok" | "warn" | "bad" | "info" | "neutral";
function status(r: AuditRow): { tone: Tone; text: string } {
  switch (r.action) {
    case "passport_issued":
      return r.chainStatus === "anchored" ? { tone: "ok", text: "Anchored" } : r.chainStatus === "pending" ? { tone: "info", text: "Writing" } : r.chainStatus === "failed" ? { tone: "bad", text: "Anchor failed" } : { tone: "neutral", text: "Recorded" };
    case "passport_anchored":
      return { tone: "ok", text: "Anchored" };
    case "passport_anchor_failed":
      return { tone: "bad", text: "Failed" };
    case "share_revoked":
    case "share_link_revoked":
      return { tone: "bad", text: "Revoked" };
    case "consent_expired":
      return { tone: "neutral", text: "Expired" };
    case "admin_escalated":
      return { tone: "warn", text: "Flagged" };
    default:
      return { tone: "ok", text: "Recorded" };
  }
}

const shortHash = (h: string) => (h.length > 14 ? `${h.slice(0, 6)}…${h.slice(-4)}` : h);

function CopyRow({ label, value }: { label: string; value: string | null }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border border-line-dark bg-canvas/60 px-4 py-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <span className="block text-[11px] text-white/50">{label}</span>
        <span className="block font-mono text-sm text-white truncate" data-testid="anchor-contract">
          {value ?? "Not switched on"}
        </span>
      </div>
      {value && (
        <button
          type="button"
          aria-label="Copy contract address"
          onClick={() => {
            navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="shrink-0 text-xs font-semibold text-white/70 hover:text-white"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      )}
    </div>
  );
}

export default function AdminConsent() {
  const [view, setView] = useState<"ledger" | "consents">("ledger");
  const [status_, setStatus] = useState("all");
  const [action, setAction] = useState("all");
  const [cOffset, setCOffset] = useState(0);
  const [aOffset, setAOffset] = useState(0);
  const consentsState = useCached<ConsentPage>(`admin-consents-${status_}-${cOffset}`, () => fetchConsents(status_, PAGE, cOffset));
  const auditState = useCached<AuditPage>(`admin-audit-${action}-${aOffset}`, () => fetchAudit(action, PAGE, aOffset));
  const systemState = useCached<SystemHealth>("admin-system", fetchSystem);
  const consents = consentsState.data;
  const audit = auditState.data;
  const system = systemState.data;
  const error = consentsState.error ?? auditState.error ?? "";
  const [check, setCheck] = useState<{ tone: Tone; text: string } | null>(null);
  const [checking, setChecking] = useState(false);


  const s = consents?.summary;
  const chain = system?.chain;
  const netName = chain?.enabled ? chain.network : "Base Sepolia";

  // "Verify Anchor Integrity": re-checks the newest passport against its recorded fingerprint, exactly like the public page.
  async function verifyAnchor() {
    setChecking(true);
    setCheck(null);
    try {
      const latest = await fetchAudit("passport_issued", 1, 0);
      const row = latest.rows[0];
      if (!row?.passportId) {
        setCheck({ tone: "neutral", text: "No passport has been issued yet." });
      } else {
        const r = await verifyPassport(row.passportId);
        const no = passportNumber(row.passportId);
        const label: Record<string, string> = {
          VERIFIED_ON_CHAIN: "Verified on blockchain",
          ANCHORING: "Writing to blockchain",
          INTACT_NOT_ANCHORED: "Intact, not on a blockchain",
          TAMPERED: "Tampered, do not trust",
          NOT_FOUND: "Not found",
        };
        setCheck({ tone: r.status === "VERIFIED_ON_CHAIN" ? "ok" : r.status === "TAMPERED" || r.status === "NOT_FOUND" ? "bad" : "warn", text: `${no}: ${label[r.status]}` });
      }
    } catch (e) {
      setCheck({ tone: "bad", text: errorMessage(e) });
    } finally {
      setChecking(false);
    }
  }

  return (
    <AdminPage
      title="Consent Registry & Audit Ledger."
      subtitle="Consent events and passport fingerprints in one trail. Consent is recorded in the audit log; only a passport's fingerprint goes on Base Sepolia."
    >
      {error && <ErrorBox message={error} />}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Trust anchor status */}
        <aside className="xl:col-span-4 bg-ink-dark text-white rounded-3xl border border-line-dark p-6" data-testid="anchor-card">
          <Mono className="!text-white/50">BLOCKCHAIN TRUST ANCHOR STATUS</Mono>
          <h2 className="font-display text-xl font-bold mt-1 mb-4">{netName} Registry Contract</h2>
          <div className="space-y-2.5">
            <CopyRow label="Contract address" value={chain?.contract ?? null} />
            <div className="rounded-xl border border-line-dark bg-canvas/60 px-4 py-3">
              <span className="block text-[11px] text-white/50">Latest block</span>
              <span className="block font-mono text-sm">{chain?.latestBlock != null ? `#${chain.latestBlock.toLocaleString("en-IN")}` : chain && !chain.enabled ? "Not switched on in this environment" : "—"}</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 mt-5 pb-5 border-b border-line-dark">
            <div>
              <span className="block text-[11px] text-white/50 leading-tight">Passports anchored</span>
              <span className="block font-display text-2xl font-extrabold mt-1" data-testid="anchor-count">
                {chain ? chain.passportsAnchored : "—"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-white/50 leading-tight">Active consents</span>
              <span className="block font-display text-2xl font-extrabold mt-1">{s ? s.active : "—"}</span>
            </div>
            <div>
              <span className="block text-[11px] text-white/50 leading-tight">Revocations recorded</span>
              <span className="block font-display text-2xl font-extrabold mt-1">{s ? s.revoked : "—"}</span>
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-line-dark bg-canvas/60 px-4 py-3 text-xs text-white/70">
            <div className="flex items-center gap-1.5 mb-1.5" aria-hidden="true">
              <span className="w-3 h-3 rounded-sm bg-ok" />
              <span className="w-3 h-0.5 bg-ok/60" />
              <span className="w-3 h-3 rounded-sm bg-ok" />
              <span className="w-3 h-0.5 bg-ok/60" />
              <span className="w-3 h-3 rounded-sm bg-ok" />
            </div>
            {chain && (chain.passportsPending > 0 || chain.passportsFailed > 0)
              ? `${chain.passportsPending} waiting · ${chain.passportsFailed} failed to write`
              : "Anyone can re-check a passport against its recorded fingerprint on the public check page."}
          </div>
          <button
            type="button"
            onClick={verifyAnchor}
            disabled={checking}
            className="mt-5 w-full px-4 py-3 rounded-xl bg-lime text-ink text-sm font-bold hover:bg-lime-strong disabled:opacity-60"
            data-testid="verify-anchor"
          >
            {checking ? "Checking…" : "Verify Anchor Integrity"}
          </button>
          {check && (
            <div className="mt-3" role="status" data-testid="verify-anchor-result">
              <Chip tone={check.tone}>{check.text}</Chip>
            </div>
          )}
        </aside>

        {/* Ledger */}
        <section className="xl:col-span-8 bg-white rounded-3xl border border-line p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
            <div>
              <Mono>IMMUTABLE AUDIT TRAIL &amp; CONSENT EVENT LEDGER</Mono>
              <h2 className="font-display text-xl font-bold mt-1">Recent consent grants, passport issues and revocations</h2>
            </div>
            <Pills
              label="Ledger view"
              value={view}
              onChange={(v) => setView(v)}
              options={[
                { v: "ledger", label: "Audit ledger" },
                { v: "consents", label: "Consents" },
              ]}
            />
          </div>

          {view === "ledger" && (
            <>
              <div className="mb-3 flex items-center gap-2 text-sm">
                <label htmlFor="action-filter" className="text-muted-strong">
                  Show
                </label>
                <select
                  id="action-filter"
                  aria-label="Filter by action"
                  value={action}
                  onChange={(e) => {
                    setAction(e.target.value);
                    setAOffset(0);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-line bg-white text-sm"
                >
                  <option value="all">All events</option>
                  {(audit?.actions ?? []).map((a) => (
                    <option key={a} value={a}>
                      {eventLabel(a)}
                    </option>
                  ))}
                </select>
              </div>
              <Table head={["Timestamp", "Event type", "Entity / SME", "Lender / recipient", "Reference", "Status"]} testId="audit-table">
                {(audit?.rows ?? []).map((r, i) => {
                  const st = status(r);
                  return (
                    <tr key={i}>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-strong">{when(r.at.replace(" ", "T"))}</td>
                      <td className="px-4 py-3 font-medium">{eventLabel(r.action)}</td>
                      <td className="px-4 py-3">{r.smeId ? <Link to={`/admin/smes/${r.smeId}`} className="underline underline-offset-2">{r.businessName ?? "(unnamed)"}</Link> : r.businessName ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-strong">{recipient(r)}</td>
                      <td className="px-4 py-3 font-mono text-xs" title={r.chainTx ?? undefined}>
                        {r.chainTx ? shortHash(r.chainTx) : <span className="text-muted">Audit log</span>}
                      </td>
                      <td className="px-4 py-3">
                        <Chip tone={st.tone}>{st.text}</Chip>
                      </td>
                    </tr>
                  );
                })}
                {audit && audit.rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-muted-strong">
                      Nothing recorded yet.
                    </td>
                  </tr>
                )}
              </Table>
              <Pager offset={aOffset} total={audit?.total ?? 0} page={PAGE} onChange={setAOffset} />
            </>
          )}

          {view === "consents" && (
            <>
              <div className="mb-3">
                <Pills
                  label="Consent status"
                  value={status_}
                  onChange={(v) => {
                    setStatus(v);
                    setCOffset(0);
                  }}
                  options={[
                    { v: "all", label: "All" },
                    { v: "active", label: "Active" },
                    { v: "revoked", label: "Revoked" },
                  ]}
                />
              </div>
              <Table head={["Business", "Lender", "Shared", "Status", "Passport"]} testId="consent-table">
                {(consents?.rows ?? []).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <Link to={`/admin/smes/${r.smeId}`} className="underline underline-offset-2">
                        {r.businessName ?? "(unnamed)"}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{r.lender}</td>
                    <td className="px-4 py-3 text-muted-strong whitespace-nowrap">{when(r.sharedAt.replace(" ", "T"))}</td>
                    <td className="px-4 py-3">
                      <Chip tone={r.status === "active" ? "ok" : "bad"}>{r.status === "active" ? "Active" : "Revoked"}</Chip>
                      {r.revokedAt && <span className="block text-[11px] text-muted mt-1">revoked {when(r.revokedAt.replace(" ", "T"))}</span>}
                    </td>
                    <td className="px-4 py-3">
                      {r.passportId ? (
                        <>
                          <Link to={`/verify/${r.passportId}`} className="underline underline-offset-2 font-semibold">
                            Verify
                          </Link>
                          {r.chainStatus === "anchored" && <span className="text-[11px] text-muted"> · on blockchain</span>}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
                {consents && consents.rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-muted-strong">
                      No consents yet. They appear when a business shares its passport with a lender.
                    </td>
                  </tr>
                )}
              </Table>
              <Pager offset={cOffset} total={consents?.total ?? 0} page={PAGE} onChange={setCOffset} />
            </>
          )}

          <p className="mt-5 rounded-xl border border-line bg-card-soft px-4 py-2.5 text-xs text-muted-strong">
            The ledger is append-only: events are recorded as they happen and cannot be edited here. Passport fingerprints are anchored on {netName}; consent events live in the audit log.
          </p>
        </section>
      </div>
    </AdminPage>
  );
}
