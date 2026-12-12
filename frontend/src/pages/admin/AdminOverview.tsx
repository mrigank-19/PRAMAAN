import { useEffect, useMemo, useState } from "react";
import { useCached } from "../../lib/pageCache";
import { Link } from "react-router-dom";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminPage } from "../../components/admin/AdminFrame";
import { Card, DarkCard, ErrorBox, Kpi, Mono, when } from "../../components/admin/ui";
import { AuditRow, fetchAnalytics, fetchAudit } from "../../lib/adminAnalytics";
import { fetchOverview, fetchSmeRows } from "../../lib/adminData";
import { inr, pct } from "../../lib/format";
import { useAsync } from "../../lib/useAsync";

const INK = "#181616";
const MUTED = "#6e6d60";

const BANDS = [
  { label: "Building", test: (n: number) => n < 50, color: "#c9c9bd" },
  { label: "Fair", test: (n: number) => n >= 50 && n < 65, color: "#f0a020" },
  { label: "Good", test: (n: number) => n >= 65 && n < 80, color: "#6f8cff" },
  { label: "Excellent", test: (n: number) => n >= 80, color: "#1fa05b" },
];

const ACTION: Record<string, string> = {
  passport_issued: "Passport issued",
  passport_shared: "Passport shared",
  share_revoked: "Access revoked",
  loan_applied: "Loan application",
  source_connected: "Source connected",
  passport_anchored: "Fingerprint anchored",
  account_created: "Account created",
};

export default function AdminOverview() {
  const overview = useCached("admin-overview", fetchOverview);
  const analytics = useCached("admin-analytics", fetchAnalytics);
  const smes = useCached("admin-smes", fetchSmeRows);
  const events: AuditRow[] = useCached("admin-recent-events", () => fetchAudit("all", 6, 0)).data?.rows ?? [];

  const o = overview.data;
  const k = analytics.data?.kpis;

  const verification = useMemo(
    () =>
      o
        ? [
            { name: "Verified", value: o.totalVerified, color: "#1fa05b" },
            { name: "Unconfirmed", value: o.totalUnconfirmed, color: "#f0a020" },
            { name: "Flagged", value: o.totalFlagged, color: "#ff6b4a" },
          ]
        : [],
    [o],
  );
  const totalRecords = verification.reduce((a, b) => a + b.value, 0);

  const bands = useMemo(() => {
    const rows = smes.data ?? [];
    const scored = rows.filter((r) => r.netScore != null && !r.excluded);
    return [
      ...BANDS.map((b) => ({ name: b.label, count: scored.filter((r) => b.test(r.netScore as number)).length, color: b.color })),
      { name: "On hold", count: rows.filter((r) => r.excluded).length, color: "#ff6b4a" },
    ];
  }, [smes.data]);

  const tiles = o
    ? [
        { label: "Registered SMEs", value: o.totalSmes, to: "/admin/smes" },
        { label: "SMEs with data connected", value: o.smesConnected, to: "/admin/smes" },
        { label: "Verified records", value: o.totalVerified, to: "/admin/verification?status=verified" },
        { label: "Flagged records", value: o.totalFlagged, to: "/admin/verification?status=flagged" },
        { label: "Pending review", value: o.pendingVerificationRequests, to: "/admin/verification" },
        { label: "Excluded for fraud", value: o.excludedForFraud, to: "/admin/smes" },
        { label: "Registered lenders", value: o.registeredLenders, to: "/admin/analytics" },
        { label: "Passports generated", value: o.passportsGenerated, to: "/admin/smes" },
        { label: "Active lender shares", value: o.passportsShared, to: "/admin/consent" },
      ]
    : [];

  return (
    <AdminPage title="Platform Overview." subtitle="Live from the platform database. Click a tile for details.">
      {(overview.error || analytics.error) && <ErrorBox message={(overview.error ?? analytics.error) as string} onRetry={() => { overview.reload(); analytics.reload(); }} />}

      {k && (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-8" data-testid="lending-strip">
          <Kpi dark label="Disbursed in the last 24 hours" value={inr(k.disbursed24hAmount)} sub={`${k.disbursed24hCount} loans`} to="/admin/analytics" />
          <Kpi dark label="Active loans" value={k.activeLoans.toLocaleString("en-IN")} sub={`${inr(k.outstandingAmount)} outstanding`} to="/admin/loans?status=disbursed" />
          <Kpi dark label="Defaulted share of loans" value={pct(k.npaRatePct)} sub="90+ days overdue" to="/admin/analytics" />
          <Kpi dark label="Awaiting lender decision" value={String(k.waitingForDecision + k.awaitingPayout)} sub="applications in progress" to="/admin/loans" />
        </div>
      )}

      {overview.loading && <div className="h-32 rounded-2xl bg-white/60 animate-pulse mb-8" />}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {tiles.map((c) => (
          <Kpi key={c.label} label={c.label} value={String(c.value)} to={c.to} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-4" testId="verification-donut">
          <Mono>VERIFICATION OUTCOMES</Mono>
          <h2 className="font-display text-lg font-bold mt-1 mb-2">Every record we checked</h2>
          <div className="relative h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={verification} dataKey="value" nameKey="name" innerRadius={62} outerRadius={86} paddingAngle={2} stroke="none" isAnimationActive={false}>
                  {verification.map((v) => (
                    <Cell key={v.name} fill={v.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v, n) => [Number(v).toLocaleString("en-IN"), String(n)]} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-display text-2xl font-extrabold">{totalRecords.toLocaleString("en-IN")}</span>
              <span className="text-[11px] text-muted-strong">records</span>
            </div>
          </div>
          <ul className="mt-2 space-y-1.5 text-sm">
            {verification.map((v) => (
              <li key={v.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: v.color }} aria-hidden="true" />
                  {v.name}
                </span>
                <span className="font-mono">{v.value.toLocaleString("en-IN")}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="xl:col-span-4" testId="band-chart">
          <Mono>SCORE BANDS</Mono>
          <h2 className="font-display text-lg font-bold mt-1 mb-2">Businesses by band</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bands} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fill: MUTED, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: MUTED, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} formatter={(v) => [String(v), "Businesses"]} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {bands.map((b) => (
                    <Cell key={b.name} fill={b.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted mt-1">Band comes from each business's latest score. On hold means the score is paused for review.</p>
        </Card>

        <DarkCard className="xl:col-span-4" testId="recent-activity">
          <span className="block font-mono text-[11px] tracking-wider uppercase text-white/50">RECENT ACTIVITY</span>
          <h2 className="font-display text-lg font-bold mt-1 mb-3">Latest audit events</h2>
          <ul className="divide-y divide-line-dark">
            {events.map((e, i) => (
              <li key={i} className="py-2.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold">{ACTION[e.action] ?? e.action.replace(/_/g, " ")}</span>
                  <span className="font-mono text-[10px] text-white/40 whitespace-nowrap">{when(e.at.replace(" ", "T"))}</span>
                </div>
                <span className="block text-xs text-white/60 mt-0.5 truncate">{e.businessName ?? "Platform"} · {e.detail}</span>
              </li>
            ))}
            {events.length === 0 && <li className="py-3 text-sm text-white/60">Nothing recorded yet.</li>}
          </ul>
          <Link to="/admin/consent" className="inline-block mt-3 text-xs font-semibold text-lime underline underline-offset-4">
            Open the audit ledger →
          </Link>
        </DarkCard>
      </div>
    </AdminPage>
  );
}
