import { useNavigate } from "react-router-dom";
import { getSmeRows } from "../../lib/adminData";

export default function AdminSmeManagement() {
  const navigate = useNavigate();
  const rows = getSmeRows();

  return (
    <div>
      <h1>SME Management</h1>
      <p className="cb-muted">All registered SMEs and their verification/passport status. Click a row for details.</p>
      <div className="cb-card" style={{ marginTop: "1.5rem", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--cb-border)" }}>
              <th style={{ padding: "0.6rem" }}>Business</th>
              <th style={{ padding: "0.6rem" }}>Industry</th>
              <th style={{ padding: "0.6rem" }}>Data sources</th>
              <th style={{ padding: "0.6rem" }}>Connection</th>
              <th style={{ padding: "0.6rem" }}>Verified</th>
              <th style={{ padding: "0.6rem" }}>Flagged</th>
              <th style={{ padding: "0.6rem" }}>Passport</th>
              <th style={{ padding: "0.6rem" }}>Shared with</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.sme.id}
                onClick={() => navigate(`/admin/smes/${row.sme.id}`)}
                style={{ borderBottom: "1px solid var(--cb-border)", cursor: "pointer" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--cb-surface)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <td style={{ padding: "0.6rem" }}>{row.sme.business_name}</td>
                <td style={{ padding: "0.6rem" }}>{row.sme.industry}</td>
                <td style={{ padding: "0.6rem" }}>
                  {row.sourcesConnected}/{row.sourcesTotal}
                </td>
                <td style={{ padding: "0.6rem" }}>
                  <span
                    style={{
                      color: row.connectionStatus === "connected" ? "var(--cb-accent)" : "inherit",
                      fontWeight: row.connectionStatus === "connected" ? 600 : 400,
                    }}
                  >
                    {row.connectionStatus === "connected" ? "Complete" : "Incomplete"}
                  </span>
                </td>
                <td style={{ padding: "0.6rem" }}>{row.verifiedCount}</td>
                <td style={{ padding: "0.6rem" }}>{row.flaggedCount}</td>
                <td style={{ padding: "0.6rem" }}>
                  {row.passportStatus === "generated" ? "Generated" : "Pending"}
                </td>
                <td style={{ padding: "0.6rem" }}>{row.sharedWithCount} lender(s)</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
