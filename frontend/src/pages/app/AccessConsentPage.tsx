import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import QRCode from "qrcode";
import Shell from "./Shell";
import {
  Consent,
  ConsentOverview,
  createShareLink,
  editConsent,
  fetchConsents,
  grantConsent,
  GrantInput,
  regrantConsent,
  revokeConsent,
  revokeShareLink,
  ShareLink,
  shareUrl,
} from "../../lib/consents";
import { parseTs } from "../../lib/format";
import { clearShellInfo } from "../../lib/session";
import { errorMessage } from "../../lib/useAsync";
import { EASE } from "../landing/shared";

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = parseTs(iso);
  return !d ? "—" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function fmtTime(iso: string): string {
  const d = parseTs(iso);
  return !d
    ? iso
    : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

const STATUS_CHIP: Record<Consent["status"], string> = {
  active: "bg-ok/15 text-ink",
  revoked: "bg-bad/15 text-ink",
  expired: "bg-section text-muted-strong",
};

const FIELD_STATUS: Record<string, { label: string; cls: string }> = {
  verified: { label: "Verified", cls: "text-[#7be0a5]" },
  pending: { label: "Pending", cls: "text-[#ffc966]" },
  not_connected: { label: "Not connected", cls: "text-white/40" },
};

function Toggle({ on, disabled, onChange, label }: { on: boolean; disabled?: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative w-9 h-5 rounded-full transition-colors shrink-0 disabled:opacity-40 ${on ? "bg-lime" : "bg-white/20"}`}
    >
      <span className={`absolute top-0.5 w-4 h-4 rounded-full transition-all ${on ? "left-[18px] bg-ink" : "left-0.5 bg-white"}`} />
    </button>
  );
}

function Modal({ children, onClose, label, testId }: { children: ReactNode; onClose: () => void; label: string; testId: string }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="pm-root w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white text-ink rounded-3xl p-6 sm:p-7"
        initial={{ y: 20, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 20, scale: 0.98 }}
        transition={{ duration: 0.2, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
        data-testid={testId}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function GrantDialog({
  data,
  editing,
  onClose,
  onSaved,
}: {
  data: ConsentOverview;
  editing: Consent | null;
  onClose: () => void;
  onSaved: (o: ConsentOverview, msg: string) => void;
}) {
  const busyLenders = new Set(data.consents.filter((c) => c.status === "active").map((c) => c.lender.id));
  const free = data.lenders.filter((l) => !busyLenders.has(l.id));
  const [lenderId, setLenderId] = useState(editing?.lender.id ?? free[0]?.id ?? "");
  const [fields, setFields] = useState<string[]>(editing ? editing.fields : data.defaultFields);
  const [purpose, setPurpose] = useState(editing?.purpose && data.purposes.includes(editing.purpose) ? editing.purpose : data.purposes[0]);
  const [days, setDays] = useState(90);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (fields.length === 0) {
      setError("Choose at least one thing to share.");
      return;
    }
    setBusy(true);
    setError("");
    const body: GrantInput = { lenderId, fields, purpose, expiryDays: days };
    try {
      const name = data.lenders.find((l) => l.id === lenderId)?.name ?? "the lender";
      const o = editing ? await editConsent(editing.id, body) : await grantConsent(body);
      onSaved(o, editing ? `Updated access for ${name}.` : `${name} can now see what you chose.`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} label={editing ? "Edit access" : "Give a lender access"} testId="grant-dialog">
      <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-2">{editing ? "EDIT ACCESS" : "NEW CONSENT"}</span>
      <h2 className="font-display text-2xl font-extrabold tracking-tight mb-5">{editing ? editing.lender.name : "Give a lender access."}</h2>
      {!editing && (
        <label className="block mb-4">
          <span className="block text-xs text-muted-strong mb-1.5">Lender</span>
          <select value={lenderId} onChange={(e) => setLenderId(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-sm" data-testid="grant-lender">
            {free.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          {free.length === 0 && <span className="block text-xs text-muted mt-1">Every lender already has access.</span>}
        </label>
      )}
      <fieldset className="mb-4">
        <legend className="block text-xs text-muted-strong mb-1.5">What they can see</legend>
        <div className="grid sm:grid-cols-2 gap-1.5">
          {data.fields.map((f) => {
            const on = fields.includes(f.key);
            const off = f.status === "not_connected";
            return (
              <label key={f.key} className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-[13px] ${on ? "border-ink bg-section" : "border-line"} ${off ? "opacity-50" : "cursor-pointer"}`}>
                <input
                  type="checkbox"
                  checked={on}
                  disabled={off && !on}
                  onChange={() => setFields((s) => (on ? s.filter((k) => k !== f.key) : [...s, f.key]))}
                  className="accent-[#161616]"
                  name={`field-${f.key}`}
                />
                {f.label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3 mb-5">
        <label className="block">
          <span className="block text-xs text-muted-strong mb-1.5">Purpose</span>
          <select value={purpose} onChange={(e) => setPurpose(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-sm" data-testid="grant-purpose">
            {data.purposes.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-xs text-muted-strong mb-1.5">Access ends after</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-sm" data-testid="grant-expiry">
            {data.expiryDays.map((d) => (
              <option key={d} value={d}>
                {d} days
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p role="alert" className="mb-4 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={onClose} className="px-4 py-3 rounded-xl border border-line text-sm font-semibold hover:border-ink">
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          disabled={busy || !lenderId}
          className="px-4 py-3 rounded-xl bg-lime text-ink text-sm font-bold border border-ink/10 hover:bg-lime-strong disabled:opacity-50"
          data-testid="grant-save"
        >
          {busy ? "Saving…" : editing ? "Save changes" : "Give access"}
        </button>
      </div>
    </Modal>
  );
}

function ReceiptDialog({ consent, data, onClose }: { consent: Consent; data: ConsentOverview; onClose: () => void }) {
  const events = data.history.filter((h) => h.detail.includes(consent.lender.name));
  return (
    <Modal onClose={onClose} label="Consent receipt" testId="receipt-dialog">
      <div className="pm-print bg-white">
        <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-2">CONSENT RECEIPT</span>
        <h2 className="font-display text-2xl font-extrabold tracking-tight mb-4">{consent.lender.name}</h2>
        <dl className="text-sm divide-y divide-line border-y border-line mb-4">
          {[
            ["Receipt no.", consent.id.slice(0, 8).toUpperCase()],
            ["What they can see", consent.fieldsLabel],
            ["Purpose", consent.purpose],
            ["Given on", fmtDate(consent.sharedAt)],
            ["Ends on", fmtDate(consent.expiresAt)],
            ["Status", consent.status === "active" ? "Active" : consent.status === "expired" ? `Expired ${fmtDate(consent.revokedAt)}` : `Revoked ${fmtDate(consent.revokedAt)}`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2">
              <dt className="text-muted">{k}</dt>
              <dd className="font-semibold text-right">{v}</dd>
            </div>
          ))}
        </dl>
        {events.length > 0 && (
          <>
            <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-2">FROM YOUR ACCESS LOG</span>
            <ul className="text-xs space-y-1.5 mb-4">
              {events.slice(0, 6).map((e, i) => (
                <li key={i} className="flex gap-3">
                  <span className="text-muted w-28 shrink-0">{fmtTime(e.at)}</span>
                  <span>{e.detail}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="text-[11px] text-muted mb-5">Recorded in the PRAMAAN access log. You can revoke access at any time.</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={onClose} className="px-4 py-3 rounded-xl border border-line text-sm font-semibold hover:border-ink">
          Close
        </button>
        <button type="button" onClick={() => window.print()} className="px-4 py-3 rounded-xl bg-ink text-white text-sm font-semibold" data-testid="receipt-print">
          Print / Save PDF
        </button>
      </div>
    </Modal>
  );
}

function LinkBox({ link }: { link: ShareLink | null }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const url = link ? shareUrl(link.token) : null;
  useEffect(() => {
    let live = true;
    if (!url) {
      setQr(null);
      return;
    }
    QRCode.toDataURL(url, { margin: 1, width: 160, color: { dark: "#161616", light: "#ffffff" } })
      .then((d) => live && setQr(d))
      .catch(() => live && setQr(null));
    return () => {
      live = false;
    };
  }, [url]);

  return (
    <div className="flex items-center gap-3 mb-3">
      <div className="w-14 h-14 rounded-lg bg-white flex items-center justify-center shrink-0 overflow-hidden">
        {qr ? (
          <img src={qr} alt="QR code for your share link" className="w-full h-full" data-testid="link-qr" />
        ) : (
          <svg viewBox="0 0 24 24" className="w-7 h-7 text-ink/30" fill="currentColor" aria-hidden="true">
            <path d="M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm8-2h3v3h-3zm3 3h2v2h-2zm-3 2h3v3h-3zm5 0h3v3h-3zm0-5h3v3h-3z" />
          </svg>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-white">Share Scoped Passport</span>
        {link && url ? (
          <span className="flex items-center gap-2 mt-1">
            <span className="text-[11px] text-white/50 truncate" data-testid="link-url">
              {url.replace(/^https?:\/\//, "")}
            </span>
            <button
              type="button"
              className="text-[11px] font-semibold text-lime shrink-0"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  window.prompt("Copy this link", url);
                }
              }}
              data-testid="link-copy"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </span>
        ) : (
          <span className="block text-[11px] text-white/50 mt-1">Anyone with the link sees only what's switched on above.</span>
        )}
      </div>
    </div>
  );
}

export default function AccessConsentPage() {
  const [data, setData] = useState<ConsentOverview | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [scope, setScope] = useState<string[] | null>(null);
  const [linkDays, setLinkDays] = useState(30);
  const [busy, setBusy] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ kind: "grant" } | { kind: "edit"; consent: Consent } | { kind: "receipt"; consent: Consent } | null>(null);

  const load = useCallback(async () => {
    try {
      const o = await fetchConsents();
      setData(o);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Default toggles: what the latest link used, otherwise the standard set (only verified items).
  useEffect(() => {
    if (!data || scope) return;
    const lastLink = data.links.find((l) => l.status === "active");
    const verified = new Set(data.fields.filter((f) => f.status === "verified").map((f) => f.key));
    setScope((lastLink ? lastLink.fields : data.defaultFields).filter((k) => verified.has(k)));
  }, [data, scope]);

  const activeLink = useMemo(() => data?.links.find((l) => l.status === "active") ?? null, [data]);

  async function act(key: string, fn: () => Promise<ConsentOverview>, msg: string) {
    setBusy(key);
    setError("");
    try {
      setData(await fn());
      setNotice(msg);
      clearShellInfo();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const active = data?.consents.filter((c) => c.status === "active").length ?? 0;

  return (
    <Shell step={5} title="Passport Sharing & Lender Consent." subtitle="Control what you share, track every lender's access, and revoke it any time.">
      {data && !data.hasPassport && (
        <div className="mb-5 px-4 py-3 rounded-xl bg-warn/10 border border-warn/30 text-sm" data-testid="no-passport">
          Issue your passport first, then you can share it.{" "}
          <Link to="/passport" className="font-semibold underline">
            Go to Passport
          </Link>
        </div>
      )}
      {(error || notice) && (
        <div
          role={error ? "alert" : "status"}
          className={`mb-5 px-4 py-3 rounded-xl text-sm flex justify-between gap-4 ${error ? "bg-bad/10 border border-bad/30" : "bg-ok/10 border border-ok/30"}`}
          data-testid={error ? "ac-error" : "ac-notice"}
        >
          <span>{error || notice}</span>
          <button type="button" aria-label="Dismiss" className="font-bold" onClick={() => (error ? setError("") : setNotice(""))}>
            ×
          </button>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-ink-dark text-white rounded-3xl p-5 sm:p-6" aria-labelledby="sd-title" data-testid="disclosure">
          <span className="block font-mono text-[11px] tracking-widest text-white/50 mb-2">SELECTIVE DISCLOSURE CONTROLS</span>
          <h2 id="sd-title" className="font-display text-xl font-bold tracking-tight mb-1">
            Choose what your link shows.
          </h2>
          <p className="text-xs text-white/50 mb-4">Switch on only what you want your link to show.</p>
          <ul className="space-y-3 mb-5">
            {!data && [0, 1, 2, 3, 4].map((i) => <li key={i} className="h-5 rounded bg-white/5 animate-pulse" />)}
            {data?.fields.map((f) => {
              const on = scope?.includes(f.key) ?? false;
              const st = FIELD_STATUS[f.status];
              return (
                <li key={f.key} className="flex items-center gap-3" data-testid={`toggle-${f.key}`}>
                  <Toggle
                    on={on}
                    label={f.label}
                    disabled={f.status === "not_connected"}
                    onChange={() => setScope((s) => (on ? (s ?? []).filter((k) => k !== f.key) : [...(s ?? []), f.key]))}
                  />
                  <span className={`flex-1 text-[13px] ${on ? "text-white" : "text-white/60"}`}>{f.label}</span>
                  <span className={`text-[11px] ${f.sensitive && !on ? "text-white/40" : st.cls}`}>{f.sensitive && !on ? "Hidden" : st.label}</span>
                </li>
              );
            })}
          </ul>

          <div className="rounded-2xl border border-line-dark bg-white/[0.03] p-4">
            <LinkBox link={activeLink} />
            <div className="flex items-center gap-2 mb-3 text-[11px] text-white/50">
              Link works for
              <select
                value={linkDays}
                onChange={(e) => setLinkDays(Number(e.target.value))}
                className="bg-transparent border border-line-dark rounded-md px-1.5 py-0.5 text-white"
                data-testid="link-days"
              >
                {[7, 30, 90].map((d) => (
                  <option key={d} value={d} className="text-ink">
                    {d} days
                  </option>
                ))}
              </select>
              {activeLink && <span className="ml-auto">{activeLink.views} view{activeLink.views === 1 ? "" : "s"}</span>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!activeLink || busy !== null}
                onClick={() => activeLink && act("link-off", () => revokeShareLink(activeLink.id), "Share link turned off. It no longer opens.")}
                className="px-3 py-2.5 rounded-xl border border-line-dark text-xs font-semibold text-white/80 hover:border-white/40 disabled:opacity-40"
                data-testid="link-revoke"
              >
                Turn off link
              </button>
              <button
                type="button"
                disabled={!data?.hasPassport || !scope?.length || busy !== null}
                onClick={() => act("link", () => createShareLink(scope ?? [], linkDays), "New share link ready. Older links still work until you turn them off.")}
                className="px-3 py-2.5 rounded-xl bg-lime text-ink text-xs font-bold hover:bg-lime-strong disabled:opacity-40"
                data-testid="link-create"
              >
                {busy === "link" ? "Creating…" : "Generate Share Link"}
              </button>
            </div>
            {data && data.links.filter((l) => l.status === "active").length > 1 && (
              <p className="mt-3 text-[11px] text-white/40">{data.links.filter((l) => l.status === "active").length} links are live. The newest is shown.</p>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white rounded-3xl border border-line p-5 sm:p-6" aria-labelledby="ledger-title" data-testid="ledger">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-1.5">ACTIVE CONSENTS &amp; ACCESS LEDGER</span>
              <h2 id="ledger-title" className="font-display text-xl font-bold tracking-tight">
                Lender Consent &amp; Access Ledger
              </h2>
              <p className="text-xs text-muted-strong mt-1">
                {active} active · purpose and end date for every lender.
              </p>
            </div>
            <button
              type="button"
              disabled={!data?.hasPassport}
              onClick={() => setDialog({ kind: "grant" })}
              className="px-3.5 py-2 rounded-xl bg-ink text-white text-xs font-semibold disabled:opacity-40"
              data-testid="grant-open"
            >
              + Give a lender access
            </button>
          </div>

          <div className="rounded-2xl border border-line overflow-hidden">
            <table className="w-full text-[13px] hidden md:table">
              <thead className="bg-card-soft">
                <tr className="text-left font-mono text-[10px] tracking-wider text-muted-strong">
                  <th className="px-4 py-3 font-medium">LENDER</th>
                  <th className="px-3 py-3 font-medium">FIELDS SHARED</th>
                  <th className="px-3 py-3 font-medium">PURPOSE</th>
                  <th className="px-3 py-3 font-medium">EXPIRY</th>
                  <th className="px-3 py-3 font-medium">STATUS</th>
                  <th className="px-4 py-3 font-medium text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {data?.consents.map((c) => (
                  <tr key={c.id} className="border-t border-line align-middle" data-testid="consent-row">
                    <td className="px-4 py-3 font-semibold">{c.lender.name}</td>
                    <td className="px-3 py-3 max-w-[180px]">{c.fieldsLabel}</td>
                    <td className="px-3 py-3">{c.purpose}</td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {c.status === "active" ? fmtDate(c.expiresAt) : `${c.status === "expired" ? "Expired" : "Revoked"} ${fmtDate(c.revokedAt)}`}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`font-mono text-[10px] font-bold uppercase px-2 py-1 rounded-md ${STATUS_CHIP[c.status]}`} data-testid="consent-status">
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {c.status === "active" ? (
                          <>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => act(c.id, () => revokeConsent(c.id), `${c.lender.name} can no longer see your passport.`)}
                              className="px-2.5 py-1 rounded-md border border-line text-xs font-semibold hover:border-bad hover:text-bad disabled:opacity-50"
                              data-testid="consent-revoke"
                            >
                              Revoke
                            </button>
                            <button type="button" onClick={() => setDialog({ kind: "edit", consent: c })} className="px-2.5 py-1 rounded-md border border-line text-xs font-semibold hover:border-ink" data-testid="consent-edit">
                              Edit
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busy !== null || !data.hasPassport}
                              onClick={() => act(c.id, () => regrantConsent(c.id, 90), `${c.lender.name} has access again for 90 days.`)}
                              className="px-2.5 py-1 rounded-md border border-line text-xs font-semibold hover:border-ink disabled:opacity-50"
                              data-testid="consent-regrant"
                            >
                              Re-grant
                            </button>
                            <button type="button" onClick={() => setDialog({ kind: "receipt", consent: c })} className="px-2.5 py-1 rounded-md border border-line text-xs font-semibold hover:border-ink" data-testid="consent-receipt">
                              Receipt
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="md:hidden divide-y divide-line">
              {data?.consents.map((c) => (
                <li key={c.id} className="p-4" data-testid="consent-card">
                  <div className="flex justify-between gap-3 mb-1">
                    <span className="font-semibold text-sm">{c.lender.name}</span>
                    <span className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${STATUS_CHIP[c.status]}`}>{c.status}</span>
                  </div>
                  <p className="text-xs text-muted-strong mb-2">
                    {c.fieldsLabel} · {c.purpose} · {c.status === "active" ? `until ${fmtDate(c.expiresAt)}` : fmtDate(c.revokedAt)}
                  </p>
                  <div className="flex gap-2">
                    {c.status === "active" ? (
                      <>
                        <button type="button" onClick={() => act(c.id, () => revokeConsent(c.id), `${c.lender.name} can no longer see your passport.`)} className="px-2.5 py-1 rounded-md border border-line text-xs font-semibold">
                          Revoke
                        </button>
                        <button type="button" onClick={() => setDialog({ kind: "edit", consent: c })} className="px-2.5 py-1 rounded-md border border-line text-xs font-semibold">
                          Edit
                        </button>
                      </>
                    ) : (
                      <>
                        <button type="button" onClick={() => act(c.id, () => regrantConsent(c.id, 90), `${c.lender.name} has access again for 90 days.`)} className="px-2.5 py-1 rounded-md border border-line text-xs font-semibold">
                          Re-grant
                        </button>
                        <button type="button" onClick={() => setDialog({ kind: "receipt", consent: c })} className="px-2.5 py-1 rounded-md border border-line text-xs font-semibold">
                          Receipt
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {data && data.consents.length === 0 && (
              <p className="p-6 text-center text-sm text-muted-strong" data-testid="no-consents">
                No lender has access yet. Apply in the Marketplace or give access here.
              </p>
            )}
            {!data && <div className="h-40 bg-section animate-pulse" />}
          </div>

          <p className="mt-4 flex items-center gap-2 text-xs text-muted-strong rounded-xl bg-card-soft border border-line px-4 py-3">
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 018 0v3" />
            </svg>
            Revoke any time. Every consent change is recorded with a timestamp in your access log below.
          </p>

          <div className="mt-6">
            <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-2">ACCESS LOG</span>
            {data && data.history.length === 0 && <p className="text-sm text-muted-strong">Nothing yet.</p>}
            <ul className="text-[13px] divide-y divide-line" data-testid="access-log">
              {data?.history.slice(0, 10).map((h, i) => (
                <li key={i} className="flex gap-4 py-2">
                  <span className="w-32 shrink-0 text-muted tabular-nums">{fmtTime(h.at)}</span>
                  <span className="text-ink">{h.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <AnimatePresence>
        {dialog && data && (dialog.kind === "grant" || dialog.kind === "edit") && (
          <GrantDialog
            key={dialog.kind === "edit" ? dialog.consent.id : "grant"}
            data={data}
            editing={dialog.kind === "edit" ? dialog.consent : null}
            onClose={() => setDialog(null)}
            onSaved={(o, msg) => {
              setData(o);
              setNotice(msg);
              setDialog(null);
              clearShellInfo();
            }}
          />
        )}
        {dialog && data && dialog.kind === "receipt" && <ReceiptDialog key={"r" + dialog.consent.id} consent={dialog.consent} data={data} onClose={() => setDialog(null)} />}
      </AnimatePresence>
    </Shell>
  );
}
