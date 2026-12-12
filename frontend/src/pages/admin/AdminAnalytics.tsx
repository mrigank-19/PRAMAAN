import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCached } from "../../lib/pageCache";
import { AdminPage } from "../../components/admin/AdminFrame";
import { Card, DarkCard, ErrorBox, Kpi, Mono, Table } from "../../components/admin/ui";
import { fetchAnalytics } from "../../lib/adminAnalytics";
import { inr, parseTs, pct } from "../../lib/format";
import { useAsync } from "../../lib/useAsync";

const MUTED = "#6e6d60";
const GRID = "#e6e6e0";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const day = (s: string) => parseTs(s)?.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) ?? s;
const lakh = (n: number) => (n >= 1e7 ? `${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `${(n / 1e5).toFixed(0)}L` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl font-extrabold tracking-tight">{title}</h2>
      {sub && <p className="text-sm text-muted-strong mt-1">{sub}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function AdminAnalytics() {
  const state = useCached("admin-analytics", fetchAnalytics);
  const a = state.data;

  const trend = a?.disbursementTrend.map((t) => ({ ...t, label: day(t.day) })) ?? [];
  const industry = a?.byIndustry.map((r) => ({ name: cap(r.industry), rate: Number(r.defaultRatePct.toFixed(1)), note: `${r.defaulted} of ${r.loans} loans` })) ?? [];
  const bands = a?.byScoreBand.map((r) => ({ name: r.band.slice(3).replace("And above", "and above"), rate: Number(r.defaultRatePct.toFixed(1)), note: `${r.defaulted} of ${r.loans}` })) ?? [];
  const funnel = a
    ? [
        { name: "Applied", value: a.funnel.applied, color: "#181616" },
        { name: "Approved", value: a.funnel.approved, color: "#6f8cff" },
        { name: "Paid out", value: a.funnel.disbursed, color: "#1fa05b" },
        { name: "Repaid in full", value: a.funnel.repaid, color: "#7fcf9f" },
        { name: "Defaulted", value: a.funnel.defaulted, color: "#ff6b4a" },
      ]
    : [];
  const book = a
    ? [
        { name: "Demo history", value: a.loanBook.synthetic, color: "#c9c9bd" },
        { name: "Real applications", value: a.loanBook.real, color: "#ebfa52" },
      ]
    : [];

  return (
    <AdminPage title="Platform Analytics." subtitle="Lending activity, risk and the application funnel across the platform.">
      {state.error && <ErrorBox message={state.error} onRetry={state.reload} />}
      {state.loading && <div className="h-64 rounded-2xl bg-white/60 animate-pulse" />}

      {a && (
        <>
          {a.loanBook.synthetic > 0 && (
            <div className="rounded-2xl bg-warn/10 border border-warn/40 px-5 py-4 text-sm mb-8" data-testid="synthetic-note">
              <strong>Demo data.</strong> {a.loanBook.synthetic.toLocaleString("en-IN")} of the {(a.loanBook.synthetic + a.loanBook.real).toLocaleString("en-IN")} loans below are synthetic history made up for the demo. {a.loanBook.real} came from real applications on this platform. No real lending data is shown.
            </div>
          )}

          <Mono className="mb-3">DISBURSEMENTS</Mono>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <Kpi dark label="Disbursed in the last 24 hours" value={inr(a.kpis.disbursed24hAmount)} sub={`${a.kpis.disbursed24hCount} loans`} />
            <Kpi dark label="Last 7 days" value={inr(a.kpis.disbursed7dAmount)} />
            <Kpi dark label="Last 30 days" value={inr(a.kpis.disbursed30dAmount)} />
            <Kpi dark label="Outstanding principal" value={inr(a.kpis.outstandingAmount)} sub={`${a.kpis.activeLoans.toLocaleString("en-IN")} active loans`} />
          </div>

          <DarkCard className="mt-4 !p-6" testId="trend-chart">
            <span className="block font-mono text-[11px] tracking-wider uppercase text-white/50">AMOUNT DISBURSED PER DAY</span>
            <h3 className="font-display text-lg font-bold mt-1 mb-3">Last 30 days</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#2a2a2a" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: "#a09f90", fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis tickFormatter={lakh} tick={{ fill: "#a09f90", fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip cursor={{ fill: "rgba(255,255,255,0.06)" }} formatter={(v) => [inr(Number(v)), "Disbursed"]} labelStyle={{ color: "#181616" }} />
                  <Bar dataKey="amount" fill="#ebfa52" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </DarkCard>

          <Section title="Risk." sub="Share of loans that went wrong, and how it splits by industry and by score at application.">
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              <Kpi label="Defaulted (90+ days overdue)" value={pct(a.kpis.npaRatePct)} sub={`${a.kpis.npaLoans} loans · ${pct(a.kpis.npaAmountPct)} of value`} />
              <Kpi label="Overdue but not yet defaulted" value={pct(a.kpis.overduePct)} sub={`${a.kpis.overdueLoans} active loans`} />
              <Kpi label="Approval rate" value={pct(a.kpis.approvalRatePct)} sub={`${a.kpis.applications30d} applications in 30 days`} />
              <Kpi label="Awaiting lender decision" value={String(a.kpis.waitingForDecision + a.kpis.awaitingPayout)} sub={`${a.kpis.waitingForDecision} to decide · ${a.kpis.awaitingPayout} to pay out`} to="/admin/loans" />
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
              <Card testId="industry-risk">
                <Mono>DEFAULT RATE BY INDUSTRY</Mono>
                <p className="text-xs text-muted-strong mt-1 mb-3">Share of paid-out loans that went 90+ days overdue.</p>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={industry} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
                      <CartesianGrid stroke={GRID} horizontal={false} />
                      <XAxis type="number" tickFormatter={(v) => `${v}%`} tick={{ fill: MUTED, fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={96} tick={{ fill: "#181616", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} formatter={(v, _n, p) => [`${v}% (${p.payload.note})`, "Default rate"]} />
                      <Bar dataKey="rate" fill="#ff6b4a" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <Card>
                <Mono>DEFAULT RATE BY SCORE BAND</Mono>
                <p className="text-xs text-muted-strong mt-1 mb-3">Score at the time of application.</p>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={bands} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid stroke={GRID} vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: MUTED, fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={(v) => `${v}%`} tick={{ fill: MUTED, fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} formatter={(v, _n, p) => [`${v}% (${p.payload.note})`, "Default rate"]} />
                      <Bar dataKey="rate" fill="#f0a020" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
            <div className="mt-4">
              <Table head={["Industry", "Loans", "Disbursed", "Avg score", "Overdue", "Defaulted", "Default rate"]}>
                {a.byIndustry.map((r) => (
                  <tr key={r.industry}>
                    <td className="px-4 py-3 font-medium capitalize">{r.industry}</td>
                    <td className="px-4 py-3 font-mono">{r.loans}</td>
                    <td className="px-4 py-3">{inr(r.disbursedAmount)}</td>
                    <td className="px-4 py-3 font-mono">{r.avgScore}</td>
                    <td className="px-4 py-3 font-mono">{r.overdue}</td>
                    <td className="px-4 py-3 font-mono">{r.defaulted}</td>
                    <td className="px-4 py-3 font-semibold">{pct(r.defaultRatePct)}</td>
                  </tr>
                ))}
              </Table>
            </div>
          </Section>

          <Section title="Funnel." sub="From application to repayment, and where loans drop out.">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <Card className="xl:col-span-8" testId="funnel-chart">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={funnel} layout="vertical" margin={{ top: 0, right: 40, left: 8, bottom: 0 }}>
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="name" width={104} tick={{ fill: "#181616", fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} formatter={(v) => [Number(v).toLocaleString("en-IN"), "Loans"]} />
                      <Bar dataKey="value" radius={[0, 6, 6, 0]} isAnimationActive={false} label={{ position: "right", fill: "#181616", fontSize: 12, formatter: (v: unknown) => Number(v).toLocaleString("en-IN") }}>
                        {funnel.map((f) => (
                          <Cell key={f.name} fill={f.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <Card className="xl:col-span-4">
                <Mono>LOAN BOOK</Mono>
                <h3 className="font-display text-lg font-bold mt-1">Demo vs real</h3>
                <div className="h-44 relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={book} dataKey="value" nameKey="name" innerRadius={48} outerRadius={70} stroke="none" paddingAngle={2} isAnimationActive={false}>
                        {book.map((b) => (
                          <Cell key={b.name} fill={b.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v, n) => [Number(v).toLocaleString("en-IN"), String(n)]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="text-sm space-y-1.5">
                  {book.map((b) => (
                    <li key={b.name} className="flex justify-between">
                      <span className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-sm border border-line" style={{ background: b.color }} aria-hidden="true" />
                        {b.name}
                      </span>
                      <span className="font-mono">{b.value.toLocaleString("en-IN")}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </Section>

          <Section title="Lenders.">
            <Table head={["Lender", "Matching criteria", "Applications", "Approval rate", "Disbursed", "Defaulted", "Default rate"]}>
              {a.lenders.map((l) => (
                <tr key={l.lender}>
                  <td className="px-4 py-3 font-medium">{l.lender}</td>
                  <td className="px-4 py-3 text-xs text-muted-strong max-w-[260px]">{l.criteria}</td>
                  <td className="px-4 py-3 font-mono">{l.applications}</td>
                  <td className="px-4 py-3">
                    {l.approvalRatePct == null ? (
                      "—"
                    ) : (
                      <span className="flex items-center gap-2">
                        <span className="w-16 h-1.5 rounded-full bg-line overflow-hidden" aria-hidden="true">
                          <span className="block h-full bg-ink rounded-full" style={{ width: `${Math.min(100, l.approvalRatePct)}%` }} />
                        </span>
                        <span className="font-mono text-xs">{pct(l.approvalRatePct)}</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{inr(l.disbursedAmount)}</td>
                  <td className="px-4 py-3 font-mono">{l.defaulted}</td>
                  <td className="px-4 py-3">{l.defaultRatePct == null ? "—" : pct(l.defaultRatePct)}</td>
                </tr>
              ))}
            </Table>
          </Section>

          <Section title="Businesses.">
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              <Kpi label="Registered businesses" value={String(a.kpis.totalSmes)} to="/admin/smes" />
              <Kpi label="Passports issued" value={String(a.kpis.passportsIssued)} />
              <Kpi label="Average score" value={String(a.kpis.averageScore)} sub="Excluding fraud-excluded businesses" />
              <Kpi label="Excluded for fraud" value={String(a.kpis.excludedForFraud)} to="/admin/verification?status=flagged" />
            </div>
          </Section>
        </>
      )}
    </AdminPage>
  );
}
