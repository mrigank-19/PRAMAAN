import { useCallback, useEffect, useState } from "react";
import { useCached } from "../../lib/pageCache";
import { useSearchParams } from "react-router-dom";
import { AdminPage } from "../../components/admin/AdminFrame";
import { Chip, ErrorBox, Pager, Pills, Table } from "../../components/admin/ui";
import { fetchLoans, LoanRow } from "../../lib/adminAnalytics";
import { inr } from "../../lib/format";
import { errorMessage } from "../../lib/useAsync";

const STATUSES = ["all", "applied", "approved", "disbursed", "rejected", "closed", "defaulted"] as const;
const PAGE = 25;

// Lenders decide on their own systems; we only show where each application stands.
const LABEL: Record<LoanRow["status"], string> = {
  applied: "Sent to lender",
  approved: "Approved by lender",
  rejected: "Declined by lender",
  disbursed: "Paid out",
  closed: "Closed",
  defaulted: "Defaulted",
};

const TONE: Record<LoanRow["status"], "ok" | "warn" | "bad" | "info" | "neutral"> = {
  applied: "warn",
  approved: "info",
  rejected: "neutral",
  disbursed: "ok",
  closed: "neutral",
  defaulted: "bad",
};

export default function AdminLoans() {
  const [params] = useSearchParams();
  const fromUrl = params.get("status") as (typeof STATUSES)[number] | null;
  const [status, setStatus] = useState<(typeof STATUSES)[number]>(fromUrl && STATUSES.includes(fromUrl) ? fromUrl : "applied");
  const [offset, setOffset] = useState(0);
  const loans = useCached(`admin-loans-${status}-${offset}`, () => fetchLoans(status, PAGE, offset));
  const data = loans.data;
  const error = loans.error ?? "";
  const load = loans.reload;

  const rows = data?.rows ?? [];

  return (
    <AdminPage
      title="Loan Applications."
      subtitle="When a business applies, we send its passport and verified data to the lender it chose. The lender decides on its own systems; here we only track where each application stands."
    >
      {error && <ErrorBox message={error} onRetry={load} />}
      <div className="mb-5">
        <Pills
          label="Application status"
          value={status}
          onChange={(s) => {
            setStatus(s);
            setOffset(0);
          }}
          options={STATUSES.map((s) => ({ v: s, label: s === "all" ? "All" : LABEL[s] }))}
        />
      </div>
      <Table head={["Borrower", "Lender", "Industry", "Score", "Amount", "Rate", "Status", "Applied"]} testId="loan-table">
        {rows.map((l) => (
          <tr key={l.id}>
            <td className="px-4 py-3 font-medium">
              {l.borrowerName}
              {l.synthetic && <span className="text-[11px] text-muted"> (demo)</span>}
            </td>
            <td className="px-4 py-3">{l.lenderName}</td>
            <td className="px-4 py-3 capitalize text-muted-strong">{l.industry}</td>
            <td className="px-4 py-3 font-mono">{l.scoreAtApplication ?? "—"}</td>
            <td className="px-4 py-3">{inr(l.amountRequested)}</td>
            <td className="px-4 py-3 font-mono">{l.interestRate != null ? `${l.interestRate}%` : "—"}</td>
            <td className="px-4 py-3">
              <Chip tone={TONE[l.status]}>{LABEL[l.status]}</Chip>
              {l.status === "disbursed" && l.daysPastDue > 0 && <span className="block text-[11px] text-bad mt-1">{l.daysPastDue}d late</span>}
            </td>
            <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{l.appliedAt.slice(0, 10)}</td>
          </tr>
        ))}
        {data && rows.length === 0 && (
          <tr>
            <td colSpan={8} className="px-4 py-6 text-muted-strong">
              Nothing in this list.
            </td>
          </tr>
        )}
      </Table>
      <Pager offset={offset} total={data?.total ?? 0} page={PAGE} onChange={setOffset} />
    </AdminPage>
  );
}
