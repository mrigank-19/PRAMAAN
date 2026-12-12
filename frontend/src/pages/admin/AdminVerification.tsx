import { useState } from "react";
import { useCached } from "../../lib/pageCache";
import { Link, useSearchParams } from "react-router-dom";
import { AdminPage } from "../../components/admin/AdminFrame";
import AdminRecordList from "../../components/admin/AdminRecordList";
import { Chip, ErrorBox, Pills } from "../../components/admin/ui";
import { fetchVerificationGroups } from "../../lib/adminData";
import type { VerificationStatus } from "../../lib/verification";
import { useAsync } from "../../lib/useAsync";

export default function AdminVerification() {
  const [searchParams] = useSearchParams();
  const initialStatus = (searchParams.get("status") as VerificationStatus | null) ?? "all";
  const [filter, setFilter] = useState<VerificationStatus | "all">(initialStatus);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const groups = useCached("admin-verification", fetchVerificationGroups);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <AdminPage title="Data Verification." subtitle="Verification results by business. Open a business to see its individual records, or its full dossier from SME Management.">
      {groups.error && <ErrorBox message={groups.error} onRetry={groups.reload} />}
      {groups.loading && <p className="text-sm text-muted-strong mb-4">Running checks…</p>}

      <div className="mb-5">
        <Pills
          label="Record status"
          value={filter}
          onChange={setFilter}
          options={[
            { v: "all", label: "All" },
            { v: "verified", label: "Verified" },
            { v: "flagged", label: "Flagged" },
            { v: "unconfirmed", label: "Unconfirmed" },
          ]}
        />
      </div>

      <div className="space-y-3">
        {(groups.data ?? []).map(({ id, businessName, results, summary }) => {
          const filtered = filter === "all" ? results : results.filter((r) => r.status === filter);
          if (filter !== "all" && filtered.length === 0) return null;
          const isOpen = expanded.has(id);
          return (
            <div key={id} className="bg-white rounded-2xl border border-line">
              <button type="button" onClick={() => toggle(id)} aria-expanded={isOpen} className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left">
                <strong className="font-display text-lg">{businessName}</strong>
                <span className="flex items-center gap-2 flex-wrap justify-end">
                  <Chip tone="ok">{summary.verified} verified</Chip>
                  {summary.flagged > 0 && <Chip tone="bad">{summary.flagged} flagged</Chip>}
                  {summary.unconfirmed > 0 && <Chip tone="warn">{summary.unconfirmed} unconfirmed</Chip>}
                  <span className="text-muted-strong text-xs ml-1" aria-hidden="true">
                    {isOpen ? "▲" : "▼"}
                  </span>
                </span>
              </button>
              {isOpen && (
                <div className="px-5 pb-5">
                  <AdminRecordList key={filter} results={filtered} compact />
                  {filtered.length === 0 && <p className="text-sm text-muted-strong">No records match this filter for this business.</p>}
                  <Link to={`/admin/smes/${id}`} className="inline-block mt-4 text-sm font-semibold underline underline-offset-4">
                    Open full dossier →
                  </Link>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </AdminPage>
  );
}
