import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { parseTs } from "../../lib/format";
import { fetchSharedView, SharedView } from "../../lib/consents";
import { concentration, inrShort, location, passportNumber, sectorLabel } from "../../components/passport/passportFormat";

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = parseTs(iso);
  return !d ? "—" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-line p-5">
      <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-2">{label}</span>
      <span className="block font-display text-2xl font-extrabold tabular-nums">{value}</span>
      {note && <span className="block text-xs text-muted-strong mt-1">{note}</span>}
    </div>
  );
}

/** Public page behind a scoped share link. Shows only the fields the business switched on. */
export default function SharedPassportPage() {
  const { token = "" } = useParams();
  const [view, setView] = useState<SharedView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.body.style.background = "#161616";
    document.title = "Shared passport · PRAMAAN";
    fetchSharedView(token)
      .then(setView)
      .catch((e) => setError(e instanceof Error ? e.message : "This link can't be opened."));
    return () => {
      document.body.style.background = "";
    };
  }, [token]);

  const d = view?.data;
  return (
    <div className="pm-root min-h-screen bg-canvas px-3 sm:px-8 py-6 font-sans">
      <header className="max-w-[1000px] mx-auto flex items-center justify-between mb-5">
        <Link to="/" className="flex items-center gap-2.5 text-white font-display font-extrabold text-lg">
          <span className="w-8 h-8 rounded-lg bg-lime text-ink flex items-center justify-center" aria-hidden="true">
            →
          </span>
          PRAMAAN
        </Link>
        <span className="font-mono text-[11px] tracking-widest text-white/50">SHARED PASSPORT</span>
      </header>
      <main className="max-w-[1000px] mx-auto bg-section text-ink rounded-[28px] p-5 sm:p-10" data-testid="shared-view">
        {!view && !error && <div className="h-60 rounded-2xl bg-white animate-pulse" />}
        {error && (
          <div className="text-center py-12" role="alert" data-testid="shared-error">
            <span className="block font-display text-2xl font-extrabold mb-2">Link unavailable</span>
            <p className="text-sm text-muted-strong">{error}</p>
          </div>
        )}
        {view && (
          <>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-2">
                  {passportNumber(view.passport.id)} · ISSUED {fmtDate(view.passport.issuedAt).toUpperCase()}
                </span>
                <h1 className="font-display text-3xl sm:text-[40px] font-extrabold tracking-tight leading-tight" data-testid="shared-name">
                  {view.business.name}.
                </h1>
                <p className="text-sm text-muted-strong mt-1">
                  {sectorLabel(view.business.industry)} · {location(view.business.address)}
                  {view.business.yearsInOperation != null ? ` · ${view.business.yearsInOperation} years in business` : ""}
                </p>
              </div>
              {d?.score && (
                <div className="rounded-2xl bg-[#123524] text-lime px-5 py-3 text-right" data-testid="shared-score">
                  <span className="font-display text-4xl font-extrabold tabular-nums">{d.score.netScore}</span>
                  <span className="text-sm text-lime/70"> / 100</span>
                  <span className="block font-mono text-[10px] tracking-widest text-lime/80">{d.score.band.toUpperCase()} BAND</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {d?.cashflow && (
                <>
                  <Tile label="AVG MONTHLY INFLOW" value={inrShort(d.cashflow.avgMonthlyInflow)} note={d.cashflow.inflowChangePct != null ? `${d.cashflow.inflowChangePct >= 0 ? "▲" : "▼"} ${Math.abs(d.cashflow.inflowChangePct)}% vs prior quarter` : undefined} />
                  <Tile label="ANNUALIZED INFLOW" value={inrShort(d.cashflow.annualInflow)} note={`${d.cashflow.monthsOfData ?? 0} months of bank data`} />
                  <Tile
                    label="NET CASH FLOW / MONTH"
                    value={d.cashflow.netCashFlow == null ? "—" : `${d.cashflow.netCashFlow < 0 ? "−" : "+"}${inrShort(Math.abs(d.cashflow.netCashFlow))}`}
                  />
                </>
              )}
              {d?.gst && <Tile label="GST COMPLIANCE" value={`${Math.round(d.gst.onTimePct)}%`} note={`${d.gst.filings} returns filed on time · GSTIN ${view.business.gstin ?? "—"}`} />}
              {d?.invoices && (
                <Tile label="INVOICES" value={d.invoices.invoices.toLocaleString("en-IN")} note={`${d.invoices.withShipment.toLocaleString("en-IN")} with shipment proof · ${d.invoices.receivableDays ?? "—"} receivable days`} />
              )}
              {d?.buyers && <Tile label="BUYER CONCENTRATION" value={concentration(d.buyers.topBuyerSharePct)} note={`${d.buyers.buyerCount} buyers`} />}
              {d?.tally && <Tile label="ACCOUNTING (TALLY)" value={d.tally.connected ? "Connected" : "Not connected"} />}
              {d?.bankRaw && <Tile label="BANK STATEMENTS" value="On request" note={d.bankRaw.note} />}
            </div>

            <div className="rounded-2xl bg-white border border-line p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
              <span className="text-muted-strong">
                Shared: <span className="text-ink font-semibold">{view.fieldsLabel}</span> · Link works until {fmtDate(view.expiresAt)}
              </span>
              <Link to={`/verify/${view.passport.id}`} className="font-semibold underline whitespace-nowrap" data-testid="shared-verify">
                Check it hasn't been changed →
              </Link>
            </div>
          </>
        )}
      </main>
      <footer className="text-center text-[11px] text-white/40 mt-5">
        PRAMAAN · The business chose what this link shows and can turn it off at any time. All names and figures are illustrative synthetic data.
      </footer>
    </div>
  );
}
