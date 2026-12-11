import { useNavigate } from "react-router-dom";
import { fetchOverview } from "../../lib/adminData";
import { fetchAnalytics } from "../../lib/adminAnalytics";
import { inr, pct } from "../../lib/format";
import { useAsync } from "../../lib/useAsync";

export default function AdminOverview() {
  const navigate = useNavigate();
  const overview = useAsync(fetchOverview, []);
  const stats = overview.data;
  const analytics = useAsync(fetchAnalytics, []);
  const k = analytics.data?.kpis;

  const cards = stats
    ? [
        { label: "Registered SMEs", value: stats.totalSmes, to: "/admin/smes" },
        { label: "SMEs with data connected", value: stats.smesConnected, to: "/admin/smes" },
        { label: "Verified records", value: stats.totalVerified, to: "/admin/verification?status=verified" },
        { label: "Flagged records", value: stats.totalFlagged, to: "/admin/verification?status=flagged" },
        { label: "Pending review", value: stats.pendingVerificationRequests, to: "/admin/verification" },
        { label: "Excluded for fraud", value: stats.excludedForFraud, to: "/admin/smes" },
        { label: "Registered lenders", value: stats.registeredLenders, to: "/admin/smes" },
        { label: "Passports generated", value: stats.passportsGenerated, to: "/admin/smes" },
        { label: "Active lender shares", value: stats.passportsShared, to: "/admin/smes" },
      ]
    : [];

  return (
    <div>
      <h1>Platform Overview</h1>
      <p className="cb-muted">Live from the platform database. Click a tile for details.</p>
      {k && (
        <div
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginTop: "1.5rem" }}
          data-testid="lending-strip"
        >
          {[
            { label: "Disbursed in the last 24 hours", value: inr(k.disbursed24hAmount), to: "/admin/analytics" },
            { label: "Active loans", value: k.activeLoans.toLocaleString("en-IN"), to: "/admin/loans?status=disbursed" },
            { label: "Defaulted share of loans", value: pct(k.npaRatePct), to: "/admin/analytics" },
            { label: "Awaiting lender decision", value: String(k.waitingForDecision + k.awaitingPayout), to: "/admin/loans" },
          ].map((c) => (
            <button
              key={c.label}
              className="cb-card"
              onClick={() => navigate(c.to)}
              style={{ textAlign: "left", cursor: "pointer", border: "1px solid var(--cb-border)", font: "inherit", color: "inherit" }}
            >
              <div className="cb-muted" style={{ fontSize: "0.85rem" }}>{c.label}</div>
              <div style={{ fontSize: "2rem", fontWeight: 700 }}>{c.value}</div>
            </button>
          ))}
        </div>
      )}
      {overview.loading && <p>Loading...</p>}
      {overview.error && <div className="cb-error">{overview.error}</div>}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "1rem",
          marginTop: "1.5rem",
        }}
      >
        {cards.map((c) => (
          <button
            key={c.label}
            className="cb-card"
            onClick={() => navigate(c.to)}
            style={{
              textAlign: "left",
              cursor: "pointer",
              border: "1px solid var(--cb-border)",
              font: "inherit",
              color: "inherit",
            }}
          >
            <div className="cb-muted" style={{ fontSize: "0.85rem" }}>
              {c.label}
            </div>
            <div style={{ fontSize: "2rem", fontWeight: 700 }}>{c.value}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
