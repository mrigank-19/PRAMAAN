import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import Shell from "./Shell";
import SharedDataTiles from "../../components/passport/SharedDataTiles";
import { location, passportNumber, sectorLabel } from "../../components/passport/passportFormat";
import { fetchLenderView, LenderView } from "../../lib/consents";
import { APPLICATION_LABEL } from "../../lib/marketplace";
import { parseTs } from "../../lib/format";
import { errorMessage } from "../../lib/useAsync";
import { EASE } from "../landing/shared";

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function fmtDate(iso: string | null | undefined): string {
  const d = parseTs(iso);
  return !d ? "—" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Things PRAMAAN never sends to a lender, whatever the business switches on. */
const NEVER_SHARED = [
  "How the score was worked out",
  "Buyer names and individual invoices",
  "Individual bank transactions",
  "Your login, email and phone number",
];

function Term({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="block font-mono text-[10px] tracking-wider text-muted-strong uppercase">{label}</span>
      <span className="block text-[15px] font-semibold text-ink mt-1 tabular-nums">{value}</span>
    </div>
  );
}

/**
 * Read-only reference view: exactly what a lender receives when this business applies.
 * There is no lender portal, so there are no decisions or actions here.
 */
export default function LenderViewPage() {
  const { lenderId = "" } = useParams();
  const [params] = useSearchParams();
  const justSent = params.get("sent") === "1";
  const [view, setView] = useState<LenderView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setView(null);
    setError("");
    fetchLenderView(lenderId)
      .then((v) => live && setView(v))
      .catch((e) => live && setError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [lenderId]);

  const lenderName = view?.lender.name ?? "the lender";
  const sent = !!view?.application;
  const shared = new Set(view?.fields ?? []);
  const app = view?.application;

  return (
    <Shell
      step={2}
      title={view ? `What ${lenderName} sees.` : "What the lender sees."}
      subtitle="The exact data PRAMAAN sends when you apply. Nothing more leaves your account."
      actions={
        <Link to="/dashboard" className="inline-block mt-3 text-sm font-semibold underline" data-testid="lender-view-back">
          ← Back to Marketplace
        </Link>
      }
    >
      {justSent && sent && (
        <div role="status" className="mb-6 px-4 py-3 rounded-xl bg-ok/10 border border-ok/30 text-sm" data-testid="lender-view-sent">
          <strong>Application sent.</strong> {lenderName} has received the data below and will decide on its own systems.
        </div>
      )}

      {error && (
        <div role="alert" className="mb-6 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm" data-testid="lender-view-error">
          {error}{" "}
          {error.toLowerCase().includes("passport") && (
            <Link to="/passport" className="font-semibold underline">
              Go to Passport
            </Link>
          )}
        </div>
      )}

      {!view && !error && <div className="h-[420px] rounded-2xl bg-white border border-line animate-pulse" aria-label="Loading" />}

      {view && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start" data-testid="lender-view">
          {/* The lender's screen, as they would receive it */}
          <motion.section
            className="xl:col-span-8"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <div className="rounded-2xl bg-ink-dark text-white px-5 py-4 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="block font-mono text-[10px] tracking-widest text-lime">REFERENCE VIEW · LENDER SIDE</span>
                <span className="block text-sm text-white/80 mt-1">
                  {sent
                    ? `This is what ${lenderName} received. They review and decide on their own systems.`
                    : `Preview: this is what ${lenderName} will receive if you apply. Nothing has been sent yet.`}
                </span>
              </div>
              <span
                className={`self-start sm:self-auto font-mono text-[10px] font-bold uppercase px-2.5 py-1 rounded-md ${sent ? "bg-lime text-ink" : "bg-white/10 text-white/80"}`}
                data-testid="lender-view-state"
              >
                {sent ? "Received" : "Not sent yet"}
              </span>
            </div>

            <div className="bg-card-soft rounded-3xl border border-line p-5 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                <div>
                  <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-2">
                    {passportNumber(view.passport.id)} · ISSUED {fmtDate(view.passport.issuedAt).toUpperCase()}
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight" data-testid="lender-view-business">
                    {view.business.name}.
                  </h2>
                  <p className="text-sm text-muted-strong mt-1">
                    {sectorLabel(view.business.industry)} · {location(view.business.address)}
                    {view.business.yearsInOperation != null ? ` · ${view.business.yearsInOperation} years in business` : ""}
                  </p>
                  <p className="font-mono text-[11px] tracking-wider text-muted-strong mt-2">GSTIN {view.business.gstin ?? "—"}</p>
                </div>
                {view.data.score && (
                  <div className="rounded-2xl bg-[#123524] text-lime px-5 py-3 text-right" data-testid="lender-view-score">
                    <span className="font-display text-4xl font-extrabold tabular-nums">{view.data.score.netScore}</span>
                    <span className="text-sm text-lime/70"> / 100</span>
                    <span className="block font-mono text-[10px] tracking-widest text-lime/80">{view.data.score.band.toUpperCase()} BAND</span>
                  </div>
                )}
              </div>

              {app && (
                <div className="bg-white rounded-2xl border border-line p-5 mb-4" data-testid="lender-view-application">
                  <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-3">LOAN REQUEST</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <Term label="Product" value={app.productName ?? "Business loan"} />
                    <Term label="Amount" value={rupees(app.amount)} />
                    <Term label="Rate quoted" value={`${app.interestRate}% p.a.`} />
                    <Term label="Tenure" value={`${app.tenorMonths} months`} />
                    <Term label="Applied on" value={fmtDate(app.appliedAt)} />
                    <Term label="Status" value={APPLICATION_LABEL[app.status] ?? app.status} />
                  </div>
                </div>
              )}

              <SharedDataTiles view={view} />

              <div className="mt-4 rounded-2xl bg-white border border-line p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <span className="text-muted-strong">
                  {view.passport.chainStatus === "anchored"
                    ? "Passport anchored on Base Sepolia, so the lender can check it hasn't been changed."
                    : "The lender can check this passport hasn't been changed since it was issued."}
                </span>
                <Link to={`/verify/${view.passport.id}`} className="font-semibold underline whitespace-nowrap" data-testid="lender-view-verify">
                  Check it →
                </Link>
              </div>
            </div>
          </motion.section>

          {/* What's in and out */}
          <aside className="xl:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-line p-5" data-testid="lender-view-fields">
              <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-1">SHARED FIELDS</span>
              <p className="font-display text-lg font-extrabold mb-3">{view.fieldsLabel}.</p>
              <ul className="space-y-2">
                {view.allFields.map((f) => {
                  const on = shared.has(f.key);
                  return (
                    <li key={f.key} className="flex items-center justify-between gap-3 text-sm" data-testid={`field-${f.key}`}>
                      <span className={on ? "text-ink" : "text-muted"}>{f.label}</span>
                      <span
                        className={`shrink-0 font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${on ? "bg-ok/15 text-ink" : "bg-section text-muted-strong"}`}
                      >
                        {on ? "✓ Shared" : "Not shared"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-line p-5">
              <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-3">CONSENT</span>
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <dt className="text-muted-strong">Purpose</dt>
                <dd className="font-semibold text-right">{view.consent.purpose}</dd>
                <dt className="text-muted-strong">Shared since</dt>
                <dd className="font-semibold text-right">{view.consent.active ? fmtDate(view.consent.sharedAt) : "On apply"}</dd>
                <dt className="text-muted-strong">Access until</dt>
                <dd className="font-semibold text-right">{view.consent.expiresAt ? fmtDate(view.consent.expiresAt) : "Until you revoke"}</dd>
              </dl>
              <Link to="/sharing" className="block mt-4 text-sm font-semibold underline" data-testid="lender-view-manage">
                Change or revoke in Access &amp; Consent →
              </Link>
            </div>

            <div className="bg-ink-dark text-white rounded-2xl border border-line-dark p-5">
              <span className="block font-mono text-[11px] tracking-wider text-lime mb-3">NEVER SHARED</span>
              <ul className="space-y-2 text-sm text-white/80">
                {NEVER_SHARED.map((t) => (
                  <li key={t} className="flex gap-2">
                    <span aria-hidden="true" className="text-white/40">—</span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      )}
    </Shell>
  );
}
