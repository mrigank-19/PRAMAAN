import { useNavigate } from "react-router-dom";
import { getPlatformOverview } from "../../lib/adminData";

export default function AdminOverview() {
  const navigate = useNavigate();
  const stats = getPlatformOverview();

  const cards = [
    { label: "Registered SMEs", value: stats.totalSmes, to: "/admin/smes" },
    { label: "SMEs with data connected", value: stats.smesConnected, to: "/admin/smes" },
    { label: "Verified records", value: stats.totalVerified, to: "/admin/verification?status=verified" },
    { label: "Flagged records", value: stats.totalFlagged, to: "/admin/verification?status=flagged" },
    { label: "Pending review", value: stats.pendingVerificationRequests, to: "/admin/verification" },
    { label: "Registered lenders", value: stats.registeredLenders, to: "/admin/smes" },
    { label: "Passports generated", value: stats.passportsGenerated, to: "/admin/smes" },
    { label: "Passports shared with lenders", value: stats.passportsShared, to: "/admin/smes" },
  ];

  return (
    <div>
      <h1>Platform Overview</h1>
      <p className="cb-muted">Aggregated across all SMEs on the platform (demo data). Click a tile for details.</p>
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
