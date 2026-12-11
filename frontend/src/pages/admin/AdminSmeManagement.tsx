import { useNavigate } from "react-router-dom";
import { fetchSmeRows } from "../../lib/adminData";
import { useAsync } from "../../lib/useAsync";

export default function AdminSmeManagement() {
  const navigate = useNavigate();
  const smes = useAsync(fetchSmeRows, []);
  const rows = smes.data ?? [];

  return (
    <div>
      <h1>SME Management</h1>
      <p className="cb-muted">All registered SMEs and their verification/passport status. Click a row for details.</p>
      {smes.loading && <p>Loading...</p>}
      {smes.error && <div className="cb-error">{smes.error}</div>}
      <div className="cb-card" style={{ marginTop: "1.5rem", overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid var(--cb-border)" }}>
              <th style={{ padding: "0.6rem" }}>Business</th>
              <th style={{ padding: "0.6rem" }}>Industry</th>
              <th style={{ padding: "0.6rem" }}>Data sources</th>
              <th style={{ padding: "0.6rem" }}>Verification steps</th>
              <th style={{ padding: "0.6rem" }}>Score</th>
              <th style={{ padding: "0.6rem" }}>Verified</th>
              <th style={{ padding: "0.6rem" }}>Flagged</th>
              <th style={{ padding: "0.6rem" }}>Passport</th>
              <th style={{ padding: "0.6rem" }}>Shared with</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => navigate(`/admin/smes/${row.id}`)}
                style={{ borderBottom: "1px solid var(--cb-border)", cursor: "pointer" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--cb-surface)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <td style={{ padding: "0.6rem" }}>{row.businessName}</td>
                <td style={{ padding: "0.6rem" }}>{row.industry ?? "—"}</td>
                <td style={{ padding: "0.6rem" }}>
                  {row.sourcesConnected}/{row.sourcesTotal}
                </td>
                <td style={{ padding: "0.6rem" }}>
                  {row.progress.completed}/{row.progress.total}
                </td>
                <td style={{ padding: "0.6rem" }}>
                  {row.excluded ? "Excluded" : row.netScore === null ? "—" : row.netScore}
                </td>
                <td style={{ padding: "0.6rem" }}>{row.verified}</td>
                <td style={{ padding: "0.6rem" }}>{row.flagged}</td>
                <td style={{ padding: "0.6rem" }}>{row.passportGenerated ? "Generated" : "Pending"}</td>
                <td style={{ padding: "0.6rem" }}>{row.sharedWithCount} lender(s)</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
