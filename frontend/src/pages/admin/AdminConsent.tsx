import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AuditPage, ConsentPage, fetchAudit, fetchConsents } from "../../lib/adminAnalytics";
import { errorMessage } from "../../lib/useAsync";

const PAGE = 20;
const label = (a: string) => a.replace(/_/g, " ");
const when = (s: string) => s.slice(0, 16).replace("T", " ");

function Pager({ offset, total, onChange }: { offset: number; total: number; onChange: (n: number) => void }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 12 }}>
      <span className="cb-muted">{total === 0 ? "0" : `${offset + 1} to ${Math.min(offset + PAGE, total)}`} of {total}</span>
      <button className="cb-btn" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - PAGE))}>Previous</button>
      <button className="cb-btn" disabled={offset + PAGE >= total} onClick={() => onChange(offset + PAGE)}>Next</button>
    </div>
  );
}

export default function AdminConsent() {
  const [tab, setTab] = useState<"consents" | "audit">("consents");
  const [status, setStatus] = useState("all");
  const [action, setAction] = useState("all");
  const [cOffset, setCOffset] = useState(0);
  const [aOffset, setAOffset] = useState(0);
  const [consents, setConsents] = useState<ConsentPage | null>(null);
  const [audit, setAudit] = useState<AuditPage | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchConsents(status, PAGE, cOffset).then(setConsents).catch((e) => setError(errorMessage(e)));
  }, [status, cOffset]);
  useEffect(() => {
    fetchAudit(action, PAGE, aOffset).then(setAudit).catch((e) => setError(errorMessage(e)));
  }, [action, aOffset]);

  const s = consents?.summary;

  return (
    <div>
      <h1>Consent &amp; Audit</h1>
      <p className="cb-muted">
        Who has access to which business's passport, and a trail of what happened and who did it.
      </p>
      {error && <div className="cb-error">{error}</div>}

      {s && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", margin: "1rem 0" }}>
          {[
            ["Active consents", s.active],
            ["Revoked consents", s.revoked],
            ["Businesses sharing", s.businessesSharing],
            ["Lenders with access", s.lendersWithAccess],
          ].map(([l, v]) => (
            <div className="cb-card" key={l as string}>
              <div className="cb-muted" style={{ fontSize: "0.85rem" }}>{l}</div>
              <div style={{ fontSize: "1.8rem", fontWeight: 700 }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, margin: "1rem 0" }}>
        {(["consents", "audit"] as const).map((t) => (
          <button
            key={t}
            className="cb-btn"
            style={{ background: tab === t ? "var(--cb-accent)" : undefined, borderColor: tab === t ? "var(--cb-accent)" : undefined }}
            onClick={() => setTab(t)}
          >
            {t === "consents" ? "Consents" : "Audit log"}
          </button>
        ))}
      </div>

      {tab === "consents" && (
        <>
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            {["all", "active", "revoked"].map((f) => (
              <button
                key={f}
                className="cb-btn"
                style={{ background: status === f ? "var(--cb-accent)" : undefined, borderColor: status === f ? "var(--cb-accent)" : undefined, textTransform: "capitalize" }}
                onClick={() => { setStatus(f); setCOffset(0); }}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="cb-card" style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }} data-testid="consent-table">
              <thead>
                <tr className="cb-muted" style={{ textAlign: "left", fontSize: "0.85rem" }}>
                  <th>Business</th><th>Lender</th><th>Shared</th><th>Status</th><th>Passport</th>
                </tr>
              </thead>
              <tbody>
                {(consents?.rows ?? []).map((r) => (
                  <tr key={r.id} style={{ borderTop: "1px solid var(--cb-border)" }}>
                    <td><Link to={`/admin/smes/${r.smeId}`}>{r.businessName ?? "(unnamed)"}</Link></td>
                    <td>{r.lender}</td>
                    <td>{when(r.sharedAt)}</td>
                    <td>
                      <span style={{ color: r.status === "active" ? "#6fcf97" : "#9b9b9b", fontWeight: 600, textTransform: "capitalize" }}>{r.status}</span>
                      {r.revokedAt && <span className="cb-muted" style={{ fontSize: "0.8rem" }}> · revoked {when(r.revokedAt)}</span>}
                    </td>
                    <td>
                      {r.passportId ? (
                        <>
                          <Link to={`/verify/${r.passportId}`}>Verify</Link>
                          {r.chainStatus === "anchored" && <span className="cb-muted" style={{ fontSize: "0.8rem" }}> · on blockchain</span>}
                        </>
                      ) : "-"}
                    </td>
                  </tr>
                ))}
                {consents && consents.rows.length === 0 && (
                  <tr><td colSpan={5} className="cb-muted" style={{ padding: 16 }}>No consents yet. They appear when a business shares its passport with a lender.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <Pager offset={cOffset} total={consents?.total ?? 0} onChange={setCOffset} />
        </>
      )}

      {tab === "audit" && (
        <>
          <div style={{ marginBottom: 12 }}>
            <label className="cb-muted" style={{ marginRight: 8 }}>Show</label>
            <select value={action} onChange={(e) => { setAction(e.target.value); setAOffset(0); }} aria-label="Filter by action">
              <option value="all">All actions</option>
              {(audit?.actions ?? []).map((a) => <option key={a} value={a}>{label(a)}</option>)}
            </select>
          </div>
          <div className="cb-card" style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }} data-testid="audit-table">
              <thead>
                <tr className="cb-muted" style={{ textAlign: "left", fontSize: "0.85rem" }}>
                  <th>When</th><th>Who</th><th>Action</th><th>Business</th><th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {(audit?.rows ?? []).map((r, i) => (
                  <tr key={i} style={{ borderTop: "1px solid var(--cb-border)" }}>
                    <td style={{ whiteSpace: "nowrap" }}>{when(r.at)}</td>
                    <td>{r.actor ?? r.actorType}<span className="cb-muted" style={{ fontSize: "0.8rem" }}> ({r.actorType})</span></td>
                    <td style={{ textTransform: "capitalize" }}>{label(r.action)}</td>
                    <td>{r.businessName ?? "-"}</td>
                    <td>{r.detail}</td>
                  </tr>
                ))}
                {audit && audit.rows.length === 0 && (
                  <tr><td colSpan={5} className="cb-muted" style={{ padding: 16 }}>Nothing recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <Pager offset={aOffset} total={audit?.total ?? 0} onChange={setAOffset} />
        </>
      )}
    </div>
  );
}
