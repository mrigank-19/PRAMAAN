import { Link } from "react-router-dom";
import { fetchAnalytics } from "../../lib/adminAnalytics";
import { inr, pct } from "../../lib/format";
import { useAsync } from "../../lib/useAsync";
import { BarRows, TrendBars } from "../../components/charts";

function Kpi({ label, value, sub, to }: { label: string; value: string; sub?: string; to?: string }) {
  const body = (
    <div className="cb-card" style={{ height: "100%" }}>
      <div className="cb-muted" style={{ fontSize: "0.85rem" }}>{label}</div>
      <div style={{ fontSize: "1.8rem", fontWeight: 700 }}>{value}</div>
      {sub && <div className="cb-muted" style={{ fontSize: "0.8rem" }}>{sub}</div>}
    </div>
  );
  return to ? <Link to={to} style={{ textDecoration: "none", color: "inherit" }}>{body}</Link> : body;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const GRID = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "1rem" } as const;

export default function AdminAnalytics() {
  const state = useAsync(fetchAnalytics, []);
  const a = state.data;

  return (
    <div>
      <h1>Platform Analytics</h1>
      <p className="cb-muted">Lending activity, risk and funnel across the platform.</p>
      {state.loading && <p>Loading...</p>}
      {state.error && <div className="cb-error">{state.error}</div>}

      {a && (
        <>
          {a.loanBook.synthetic > 0 && (
            <div className="cb-card" style={{ margin: "12px 0", borderColor: "#f2c94c" }} data-testid="synthetic-note">
              <strong>Demo data.</strong> {a.loanBook.synthetic.toLocaleString("en-IN")} of the{" "}
              {(a.loanBook.synthetic + a.loanBook.real).toLocaleString("en-IN")} loans below are synthetic history made up
              for the demo. {a.loanBook.real} came from real applications on this platform. No real lending data is shown.
            </div>
          )}

          <h2>Disbursements</h2>
          <div style={GRID}>
            <Kpi label="Disbursed in the last 24 hours" value={inr(a.kpis.disbursed24hAmount)} sub={`${a.kpis.disbursed24hCount} loans`} />
            <Kpi label="Last 7 days" value={inr(a.kpis.disbursed7dAmount)} />
            <Kpi label="Last 30 days" value={inr(a.kpis.disbursed30dAmount)} />
            <Kpi label="Outstanding principal" value={inr(a.kpis.outstandingAmount)} sub={`${a.kpis.activeLoans.toLocaleString("en-IN")} active loans`} />
          </div>
          <div className="cb-card" style={{ marginTop: 16 }}>
            <strong>Amount disbursed per day, last 30 days</strong>
            <TrendBars rows={a.disbursementTrend} />
          </div>

          <h2>Risk</h2>
          <div style={GRID}>
            <Kpi label="Defaulted (90+ days overdue)" value={pct(a.kpis.npaRatePct)} sub={`${a.kpis.npaLoans} loans · ${pct(a.kpis.npaAmountPct)} of value`} />
            <Kpi label="Overdue but not yet defaulted" value={pct(a.kpis.overduePct)} sub={`${a.kpis.overdueLoans} active loans`} />
            <Kpi label="Approval rate" value={pct(a.kpis.approvalRatePct)} sub={`${a.kpis.applications30d} applications in 30 days`} />
            <Kpi label="Awaiting lender decision" value={String(a.kpis.waitingForDecision + a.kpis.awaitingPayout)} sub={`${a.kpis.waitingForDecision} to decide · ${a.kpis.awaitingPayout} to pay out`} to="/admin/loans" />
          </div>

          <div className="cb-grid-2" style={{ marginTop: 16 }}>
            <div className="cb-card" data-testid="industry-risk">
              <strong>Default rate by industry</strong>
              <p className="cb-muted" style={{ marginTop: 4 }}>Share of paid-out loans that went 90+ days overdue.</p>
              <BarRows
                color="#ef5b5b"
                rows={a.byIndustry.map((r) => ({
                  label: cap(r.industry),
                  value: r.defaultRatePct,
                  text: pct(r.defaultRatePct),
                  sub: `${r.defaulted} of ${r.loans} loans`,
                }))}
              />
            </div>
            <div className="cb-card">
              <strong>Default rate by score band</strong>
              <p className="cb-muted" style={{ marginTop: 4 }}>Score at the time of application.</p>
              <BarRows
                color="#f2c94c"
                rows={a.byScoreBand.map((r) => ({
                  label: r.band.slice(3).replace("And above", "and above"),
                  value: r.defaultRatePct,
                  text: pct(r.defaultRatePct),
                  sub: `${r.defaulted} of ${r.loans}`,
                }))}
              />
            </div>
          </div>

          <div className="cb-card" style={{ marginTop: 16, overflowX: "auto" }}>
            <strong>Industry breakdown</strong>
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
              <thead>
                <tr className="cb-muted" style={{ textAlign: "left", fontSize: "0.85rem" }}>
                  <th>Industry</th><th>Loans</th><th>Disbursed</th><th>Avg score</th><th>Overdue</th><th>Defaulted</th><th>Default rate</th>
                </tr>
              </thead>
              <tbody>
                {a.byIndustry.map((r) => (
                  <tr key={r.industry} style={{ borderTop: "1px solid var(--cb-border)" }}>
                    <td style={{ textTransform: "capitalize" }}>{r.industry}</td>
                    <td>{r.loans}</td>
                    <td>{inr(r.disbursedAmount)}</td>
                    <td>{r.avgScore}</td>
                    <td>{r.overdue}</td>
                    <td>{r.defaulted}</td>
                    <td><strong>{pct(r.defaultRatePct)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2>Funnel</h2>
          <div className="cb-card">
            <BarRows
              rows={[
                { label: "Applied", value: a.funnel.applied, text: a.funnel.applied.toLocaleString("en-IN") },
                { label: "Approved", value: a.funnel.approved, text: a.funnel.approved.toLocaleString("en-IN"), sub: pct((a.funnel.approved / Math.max(a.funnel.applied, 1)) * 100) },
                { label: "Paid out", value: a.funnel.disbursed, text: a.funnel.disbursed.toLocaleString("en-IN"), sub: pct((a.funnel.disbursed / Math.max(a.funnel.applied, 1)) * 100) },
                { label: "Repaid in full", value: a.funnel.repaid, text: a.funnel.repaid.toLocaleString("en-IN") },
                { label: "Defaulted", value: a.funnel.defaulted, text: a.funnel.defaulted.toLocaleString("en-IN") },
              ]}
            />
          </div>

          <h2>Lenders</h2>
          <div className="cb-card" style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr className="cb-muted" style={{ textAlign: "left", fontSize: "0.85rem" }}>
                  <th>Lender</th><th>Matching criteria</th><th>Applications</th><th>Approval rate</th><th>Disbursed</th><th>Defaulted</th><th>Default rate</th>
                </tr>
              </thead>
              <tbody>
                {a.lenders.map((l) => (
                  <tr key={l.lender} style={{ borderTop: "1px solid var(--cb-border)" }}>
                    <td>{l.lender}</td>
                    <td style={{ fontSize: 12 }}>{l.criteria}</td>
                    <td>{l.applications}</td>
                    <td>{l.approvalRatePct == null ? "-" : pct(l.approvalRatePct)}</td>
                    <td>{inr(l.disbursedAmount)}</td>
                    <td>{l.defaulted}</td>
                    <td>{l.defaultRatePct == null ? "-" : pct(l.defaultRatePct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2>Businesses</h2>
          <div style={GRID}>
            <Kpi label="Registered businesses" value={String(a.kpis.totalSmes)} to="/admin/smes" />
            <Kpi label="Passports issued" value={String(a.kpis.passportsIssued)} />
            <Kpi label="Average score" value={String(a.kpis.averageScore)} sub="Excluding fraud-excluded businesses" />
            <Kpi label="Excluded for fraud" value={String(a.kpis.excludedForFraud)} to="/admin/verification?status=flagged" />
          </div>
        </>
      )}
    </div>
  );
}
