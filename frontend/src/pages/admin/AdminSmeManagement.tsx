import { useMemo, useState } from "react";
import { useCached } from "../../lib/pageCache";
import { useNavigate } from "react-router-dom";
import { AdminPage } from "../../components/admin/AdminFrame";
import { Chip, ErrorBox, Table } from "../../components/admin/ui";
import { fetchSmeRows } from "../../lib/adminData";
import { useAsync } from "../../lib/useAsync";

export default function AdminSmeManagement() {
  const navigate = useNavigate();
  const smes = useCached("admin-smes", fetchSmeRows);
  const [q, setQ] = useState("");
  const rows = useMemo(() => (smes.data ?? []).filter((r) => r.businessName.toLowerCase().includes(q.trim().toLowerCase())), [smes.data, q]);

  return (
    <AdminPage title="SME Management." subtitle="All registered businesses and their verification and passport status. Open one to see its dossier.">
      {smes.error && <ErrorBox message={smes.error} onRetry={smes.reload} />}
      <div className="mb-5">
        <label htmlFor="sme-search" className="sr-only">
          Search businesses
        </label>
        <input
          id="sme-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by business name"
          className="w-full sm:w-80 px-4 py-2.5 rounded-xl bg-white border border-line text-sm focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10"
        />
      </div>
      {smes.loading && <div className="h-40 rounded-2xl bg-white/60 animate-pulse" />}
      {smes.data && (
        <Table head={["Business", "Industry", "Data sources", "Verification steps", "Score", "Verified", "Flagged", "Passport", "Shared with"]}>
          {rows.map((row) => (
            <tr key={row.id} onClick={() => navigate(`/admin/smes/${row.id}`)} className="cursor-pointer hover:bg-card-soft transition-colors" data-testid="sme-row">
              <td className="px-4 py-3 font-semibold">{row.businessName}</td>
              <td className="px-4 py-3 capitalize text-muted-strong">{row.industry ?? "—"}</td>
              <td className="px-4 py-3 font-mono">
                {row.sourcesConnected}/{row.sourcesTotal}
              </td>
              <td className="px-4 py-3 font-mono">
                {row.progress.completed}/{row.progress.total}
              </td>
              <td className="px-4 py-3">{row.excluded ? <Chip tone="bad">Excluded</Chip> : row.netScore === null ? "—" : <span className="font-mono font-semibold">{Math.round(row.netScore)}</span>}</td>
              <td className="px-4 py-3 font-mono">{row.verified}</td>
              <td className="px-4 py-3">{row.flagged > 0 ? <Chip tone="bad">{row.flagged}</Chip> : <span className="font-mono">0</span>}</td>
              <td className="px-4 py-3">
                <Chip tone={row.passportGenerated ? "ok" : "neutral"}>{row.passportGenerated ? "Generated" : "Pending"}</Chip>
              </td>
              <td className="px-4 py-3 text-muted-strong">{row.sharedWithCount} lender(s)</td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={9} className="px-4 py-6 text-muted-strong">
                No business matches that search.
              </td>
            </tr>
          )}
        </Table>
      )}
    </AdminPage>
  );
}
