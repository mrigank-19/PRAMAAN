import { SharedView } from "../../lib/consents";
import { concentration, inrShort } from "./passportFormat";

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-line p-5">
      <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-2">{label}</span>
      <span className="block font-display text-2xl font-extrabold tabular-nums">{value}</span>
      {note && <span className="block text-xs text-muted-strong mt-1">{note}</span>}
    </div>
  );
}

/** The data tiles a lender or share-link viewer gets. Only the shared fields are present in `view.data`. */
export default function SharedDataTiles({ view }: { view: Pick<SharedView, "data" | "business"> }) {
  const d = view.data;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4" data-testid="shared-tiles">
      {d.cashflow && (
        <>
          <Tile
            label="AVG MONTHLY INFLOW"
            value={inrShort(d.cashflow.avgMonthlyInflow)}
            note={d.cashflow.inflowChangePct != null ? `${d.cashflow.inflowChangePct >= 0 ? "▲" : "▼"} ${Math.abs(d.cashflow.inflowChangePct)}% vs prior quarter` : undefined}
          />
          <Tile label="ANNUALIZED INFLOW" value={inrShort(d.cashflow.annualInflow)} note={`${d.cashflow.monthsOfData ?? 0} months of bank data`} />
          <Tile
            label="NET CASH FLOW / MONTH"
            value={d.cashflow.netCashFlow == null ? "—" : `${d.cashflow.netCashFlow < 0 ? "−" : "+"}${inrShort(Math.abs(d.cashflow.netCashFlow))}`}
          />
        </>
      )}
      {d.gst && <Tile label="GST COMPLIANCE" value={`${Math.round(d.gst.onTimePct)}%`} note={`${d.gst.filings} returns filed on time · GSTIN ${view.business.gstin ?? "—"}`} />}
      {d.invoices && (
        <Tile
          label="INVOICES"
          value={d.invoices.invoices.toLocaleString("en-IN")}
          note={`${d.invoices.withShipment.toLocaleString("en-IN")} with shipment proof · ${d.invoices.receivableDays ?? "—"} receivable days`}
        />
      )}
      {d.buyers && <Tile label="BUYER CONCENTRATION" value={concentration(d.buyers.topBuyerSharePct)} note={`${d.buyers.buyerCount} buyers`} />}
      {d.tally && <Tile label="ACCOUNTING (TALLY)" value={d.tally.connected ? "Connected" : "Not connected"} />}
      {d.bankRaw && <Tile label="BANK STATEMENTS" value="On request" note={d.bankRaw.note} />}
    </div>
  );
}
