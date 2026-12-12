import { useMemo, useState, type ReactNode } from "react";
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Shell from "./Shell";
import { api } from "../../lib/api";
import { useCached } from "../../lib/pageCache";
import { concentration, inrShort } from "../../components/passport/passportFormat";

interface Month {
  month: string;
  inflow: number;
  outflow: number;
}

interface Buyer {
  name: string;
  amount: number;
  invoices: number;
  sharePct: number;
}

interface Financials {
  months: Month[];
  monthsOfData: number | null;
  annualInflow: number | null;
  avgMonthlyInflow: number | null;
  avgMonthlyOutflow: number | null;
  netCashFlow: number | null;
  inflowChangePct: number | null;
  receivableDays: number | null;
  topBuyers: Buyer[];
  buyerCount: number;
  topBuyerSharePct: number | null;
  gstFilings: number;
  gstOnTimePct: number | null;
}

// Share of average inflow that can comfortably go to loan repayments.
const EMI_SHARE = 0.35;

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (ym: string) => MONTH_SHORT[Number(ym.slice(5, 7)) - 1] ?? ym;
const monthLong = (ym: string) => `${monthLabel(ym)} ${ym.slice(0, 4)}`;
const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const axisLakhs = (n: number) => (n >= 1e5 ? `₹${Math.round(n / 1e5)}L` : n === 0 ? "0" : `₹${Math.round(n / 1e3)}k`);

function Tile({ label, value, note, testId, tone }: { label: string; value: string; note?: string; testId?: string; tone?: "ok" | "warn" }) {
  return (
    <div className="bg-white rounded-2xl border border-line p-5">
      <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-2">{label}</span>
      <span className="block font-display text-[28px] sm:text-3xl font-extrabold tracking-tight tabular-nums whitespace-nowrap" data-testid={testId}>
        {value}
      </span>
      {note && (
        <span className={`block text-xs mt-1.5 ${tone === "ok" ? "text-ok font-semibold" : tone === "warn" ? "text-ink font-semibold" : "text-muted-strong"}`}>{note}</span>
      )}
    </div>
  );
}

function ChartTooltip({ active, payload, limit }: { active?: boolean; payload?: { payload: Month & { peak: boolean } }[]; limit: number }) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  const net = m.inflow - m.outflow;
  return (
    <div className="rounded-xl bg-white text-ink px-3.5 py-2.5 text-xs shadow-lg min-w-[180px]">
      <span className="block font-semibold mb-1.5">
        {monthLong(m.month)}
        {m.peak && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-lime text-[10px] font-bold">PEAK</span>}
      </span>
      <div className="flex justify-between gap-4"><span className="text-muted">Money in</span><span className="font-semibold tabular-nums">{rupees(m.inflow)}</span></div>
      <div className="flex justify-between gap-4"><span className="text-muted">Money out</span><span className="font-semibold tabular-nums">{rupees(m.outflow)}</span></div>
      <div className="flex justify-between gap-4 pt-1 mt-1 border-t border-line">
        <span className="text-muted">Net</span>
        <span className="font-semibold tabular-nums">{net >= 0 ? "+" : "−"}{rupees(Math.abs(net))}</span>
      </div>
      <div className="flex justify-between gap-4"><span className="text-muted">EMI limit</span><span className="font-semibold tabular-nums">{rupees(limit)}</span></div>
    </div>
  );
}

function LegendKey({ swatch, label }: { swatch: ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[11px] text-white/70">
      {swatch}
      {label}
    </span>
  );
}

export default function FinancialHealthPage() {
  const f = useCached("financials", () => api<Financials>("/api/financials"));
  const d = f.data;
  const [showTable, setShowTable] = useState(false);

  const chart = useMemo(() => {
    const months = d?.months ?? [];
    if (months.length === 0) return null;
    // Strongest two back-to-back months by money in.
    let peakAt = 0;
    for (let i = 1; i < months.length - 1; i++) {
      if (months[i].inflow + months[i + 1].inflow > months[peakAt].inflow + months[peakAt + 1].inflow) peakAt = i;
    }
    const twoMonths = months.length >= 2;
    const rows = months.map((m, i) => ({ ...m, peak: twoMonths ? i === peakAt || i === peakAt + 1 : true }));
    const yearIn = months.reduce((s, m) => s + m.inflow, 0);
    const peakIn = twoMonths ? months[peakAt].inflow + months[peakAt + 1].inflow : months[0].inflow;
    const peakLabel = twoMonths ? `${monthLabel(months[peakAt].month)}–${monthLabel(months[peakAt + 1].month)}` : monthLabel(months[0].month);
    const best = months.reduce((a, b) => (b.inflow > a.inflow ? b : a));
    const lean = months.reduce((a, b) => (b.inflow < a.inflow ? b : a));
    const positive = months.filter((m) => m.inflow >= m.outflow).length;
    return { rows, peakLabel, peakShare: yearIn ? Math.round((peakIn / yearIn) * 100) : 0, best, lean, positive };
  }, [d]);

  const limit = d?.avgMonthlyInflow ? Math.round(d.avgMonthlyInflow * EMI_SHARE) : 0;
  const change = d?.inflowChangePct;
  const net = d?.netCashFlow;
  const noData = d && (d.months?.length ?? 0) === 0;

  return (
    <Shell step={3} title="Financial Health & Cash Flow." subtitle="Bank-verified cash flow, receivable cycles and repayment metrics.">
      {f.error && (
        <p role="alert" className="mb-4 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm">
          {f.error}
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6" data-testid="health-tiles">
        <Tile
          label="AVG MONTHLY INFLOW"
          value={f.loading ? "…" : inrShort(d?.avgMonthlyInflow)}
          note={change == null ? "Last 12 months" : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}% vs prior quarter`}
          tone={change != null && change >= 0 ? "ok" : change != null ? "warn" : undefined}
          testId="tile-avg-inflow"
        />
        <Tile label="ANNUALIZED INFLOW" value={f.loading ? "…" : inrShort(d?.annualInflow)} note="Based on bank credits" testId="tile-annual" />
        <Tile
          label="RECEIVABLE DAYS"
          value={f.loading ? "…" : d?.receivableDays != null ? `${d.receivableDays} Days` : "—"}
          note="Invoice to payment, on average"
          testId="tile-receivable"
        />
        <Tile
          label="TAX COMPLIANCE"
          value={f.loading ? "…" : d?.gstOnTimePct != null ? `${Math.round(d.gstOnTimePct)}%` : "—"}
          note={d?.gstFilings ? `${d.gstFilings} GST returns, filed on time` : "No GST returns yet"}
          testId="tile-gst"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        <section className="lg:col-span-8 bg-ink-dark text-white rounded-3xl p-5 sm:p-7" aria-labelledby="cf-title" data-testid="cashflow-chart">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
            <div>
              <span className="block font-mono text-[11px] tracking-widest text-white/50 mb-1.5">CASH FLOW · LAST 12 MONTHS</span>
              <h2 id="cf-title" className="font-display text-xl sm:text-2xl font-bold tracking-tight" data-testid="peak-headline">
                {chart ? (
                  <>
                    Peak in <span className="text-lime">{chart.peakLabel}</span> brings {chart.peakShare}% of yearly inflow
                  </>
                ) : (
                  "Monthly money in and out"
                )}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowTable((s) => !s)}
              className="self-start px-3 py-1.5 rounded-lg border border-line-dark text-xs text-white/80 hover:text-white hover:border-white/40"
              aria-pressed={showTable}
              data-testid="toggle-table"
            >
              {showTable ? "Show chart" : "Show table"}
            </button>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 mb-3">
            <LegendKey swatch={<span className="w-3 h-3 rounded-sm bg-[#5c5c55]" />} label="Money in" />
            <LegendKey swatch={<span className="w-3 h-3 rounded-sm bg-lime" />} label="Money in · peak months" />
            <LegendKey swatch={<span className="w-4 h-0.5 bg-white rounded" />} label="Money out" />
            <LegendKey swatch={<span className="w-4 border-t-2 border-dashed border-bad" />} label={`Comfortable EMI limit (${inrShort(limit)})`} />
          </div>

          {f.loading && <div className="h-[280px] rounded-2xl bg-white/5 animate-pulse" />}
          {noData && <div className="h-[200px] flex items-center justify-center text-sm text-white/60">Connect your bank account to see cash flow.</div>}

          {chart && !showTable && (
            <div className="h-[280px] -ml-2" role="img" aria-label={`Bar chart of monthly money in with a line for money out. Peak months ${chart.peakLabel}.`}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chart.rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="22%">
                  <CartesianGrid vertical={false} stroke="#2a2a2a" />
                  <XAxis dataKey="month" tickFormatter={monthLabel} tick={{ fill: "rgba(255,255,255,0.55)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={axisLakhs} tick={{ fill: "rgba(255,255,255,0.55)", fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
                  <Tooltip cursor={{ fill: "rgba(255,255,255,0.06)" }} content={<ChartTooltip limit={limit} />} isAnimationActive={false} />
                  <Bar dataKey="inflow" name="Money in" radius={[4, 4, 0, 0]} maxBarSize={34} animationDuration={800}>
                    {chart.rows.map((r) => (
                      <Cell key={r.month} fill={r.peak ? "#ebfa52" : "#5c5c55"} />
                    ))}
                  </Bar>
                  <Line dataKey="outflow" name="Money out" type="monotone" stroke="#ffffff" strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: "#181616", strokeWidth: 2 }} animationDuration={800} />
                  {limit > 0 && <ReferenceLine y={limit} stroke="#ff6b4a" strokeDasharray="5 4" strokeWidth={1.5} />}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {chart && showTable && (
            <div className="overflow-x-auto" data-testid="cashflow-table">
              <table className="w-full text-xs tabular-nums">
                <thead>
                  <tr className="text-white/50 text-left">
                    <th className="py-2 font-medium">Month</th>
                    <th className="py-2 font-medium text-right">Money in</th>
                    <th className="py-2 font-medium text-right">Money out</th>
                    <th className="py-2 font-medium text-right">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {chart.rows.map((r) => (
                    <tr key={r.month} className="border-t border-line-dark">
                      <td className="py-1.5">
                        {monthLong(r.month)} {r.peak && <span className="ml-1 text-lime font-mono text-[10px]">PEAK</span>}
                      </td>
                      <td className="py-1.5 text-right">{rupees(r.inflow)}</td>
                      <td className="py-1.5 text-right">{rupees(r.outflow)}</td>
                      <td className="py-1.5 text-right">
                        {r.inflow >= r.outflow ? "+" : "−"}
                        {rupees(Math.abs(r.inflow - r.outflow))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-4 text-[11px] text-white/45">
            The dashed line is about a third of your average monthly inflow. Keeping total EMIs below it leaves room for day-to-day costs.
          </p>
        </section>

        <section className="lg:col-span-4 bg-white rounded-3xl border border-line p-5 sm:p-6 flex flex-col" aria-labelledby="buyers-title" data-testid="top-buyers">
          <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-1.5">TOP BUYERS</span>
          <h2 id="buyers-title" className="font-display text-xl font-bold tracking-tight mb-1">
            Who pays you most.
          </h2>
          <p className="text-xs text-muted-strong mb-5">
            {d ? `${d.buyerCount} buyer${d.buyerCount === 1 ? "" : "s"} on your invoices · share of invoiced value` : " "}
          </p>
          {d && d.topBuyers.length === 0 && <p className="text-sm text-muted-strong">Upload invoices to see your buyers.</p>}
          <ul className="space-y-3.5 flex-1">
            {(d?.topBuyers ?? []).map((b, i) => (
              <li key={b.name} data-testid="buyer-row">
                <div className="flex justify-between text-sm mb-1.5 gap-3">
                  <span className="font-semibold truncate">
                    <span className="font-mono text-[11px] text-muted mr-1.5">{String(i + 1).padStart(2, "0")}</span>
                    {b.name}
                  </span>
                  <span className="tabular-nums font-semibold">{b.sharePct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-section overflow-hidden">
                  <div className={`h-full rounded-full ${i === 0 ? "bg-ink" : "bg-muted"}`} style={{ width: `${Math.round((b.sharePct / d!.topBuyers[0].sharePct) * 100)}%` }} />
                </div>
                <span className="block text-[11px] text-muted mt-1 tabular-nums">
                  {inrShort(b.amount)} · {b.invoices} invoice{b.invoices === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ul>
          {d?.topBuyerSharePct != null && (
            <div className="mt-5 pt-4 border-t border-line flex justify-between text-sm">
              <span className="text-muted-strong">Customer concentration</span>
              <span className="font-semibold" data-testid="concentration">{concentration(d.topBuyerSharePct)}</span>
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6" data-testid="extra-tiles">
        <Tile label="AVG MONTHLY OUTFLOW" value={f.loading ? "…" : inrShort(d?.avgMonthlyOutflow)} note="Payments out of your bank" testId="tile-outflow" />
        <Tile
          label="NET CASH FLOW / MONTH"
          value={f.loading ? "…" : net == null ? "—" : `${net < 0 ? "−" : "+"}${inrShort(Math.abs(net))}`}
          note={chart ? `${chart.positive} of ${chart.rows.length} months positive` : undefined}
          testId="tile-net"
        />
        <Tile label="CUSTOMER CONCENTRATION" value={f.loading ? "…" : concentration(d?.topBuyerSharePct).split(" ")[0]} note={d?.topBuyerSharePct != null ? `Top buyer is ${Math.round(d.topBuyerSharePct)}% of sales` : undefined} testId="tile-concentration" />
        <Tile label="MONTHS OF DATA" value={f.loading ? "…" : d?.monthsOfData != null ? `${d.monthsOfData}` : "—"} note="Verified bank history" testId="tile-months" />
      </div>

      {chart && (
        <div className="grid sm:grid-cols-2 gap-4" data-testid="best-lean">
          <div className="bg-white rounded-2xl border border-line p-5 flex items-center justify-between gap-4">
            <div>
              <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-1.5">STRONGEST MONTH</span>
              <span className="block font-display text-2xl font-extrabold">{monthLong(chart.best.month)}</span>
            </div>
            <span className="font-display text-xl font-bold tabular-nums">{inrShort(chart.best.inflow)}</span>
          </div>
          <div className="bg-white rounded-2xl border border-line p-5 flex items-center justify-between gap-4">
            <div>
              <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-1.5">LEANEST MONTH</span>
              <span className="block font-display text-2xl font-extrabold">{monthLong(chart.lean.month)}</span>
            </div>
            <span className="font-display text-xl font-bold tabular-nums">{inrShort(chart.lean.inflow)}</span>
          </div>
        </div>
      )}
    </Shell>
  );
}
