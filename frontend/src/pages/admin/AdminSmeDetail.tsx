import { useEffect, useMemo, useState } from "react";
import { clearPageCache, useCached } from "../../lib/pageCache";
import { Link, useParams } from "react-router-dom";
import { AdminPage } from "../../components/admin/AdminFrame";
import AdminRecordList, { SOURCE_NAME } from "../../components/admin/AdminRecordList";
import { Card, Chip, DarkCard, ErrorBox, Kpi, Mono, Table, when } from "../../components/admin/ui";
import PassportCard from "../../components/passport/PassportCard";
import PassportWallet from "../../components/passport/PassportWallet";
import { location, passportNumber } from "../../components/passport/passportFormat";
import { fetchSmeDetail, fetchSmePhoto, postSmeNote } from "../../lib/adminData";
import { AuditRow, fetchSmeAudit } from "../../lib/adminAnalytics";
import { useAsync, errorMessage } from "../../lib/useAsync";
import { parseTs } from "../../lib/format";
import type { VerificationResult } from "../../lib/verification";

type Tone = "ok" | "warn" | "bad" | "neutral";

/** One row of the reconciliation summary: what was checked, how it came out. */
function groupRows(results: VerificationResult[], identityVerified: boolean | undefined) {
  const rows: { key: string; title: string; tone: Tone; label: string; line: string }[] = [
    {
      key: "identity",
      title: "Identity & Registration",
      tone: identityVerified ? "ok" : "neutral",
      label: identityVerified ? "Verified" : "Pending",
      line: identityVerified ? "DigiLocker verified · PAN & GSTIN match" : "Owner identity not verified yet",
    },
  ];
  const by = new Map<string, VerificationResult[]>();
  for (const r of results) by.set(r.sourceType, [...(by.get(r.sourceType) ?? []), r]);
  for (const [type, list] of by) {
    const v = list.filter((r) => r.status === "verified").length;
    const f = list.filter((r) => r.status === "flagged");
    const u = list.filter((r) => r.status === "unconfirmed").length;
    const tone: Tone = f.length ? "bad" : u ? "warn" : "ok";
    rows.push({
      key: type,
      title: SOURCE_NAME[type] ?? type,
      tone,
      label: f.length ? "Flagged" : u ? "Unconfirmed" : "Verified",
      line: f.length ? `${f.length} flagged · ${f[0].detail}` : `${v} verified${u ? ` · ${u} unconfirmed` : ""}`,
    });
  }
  return rows;
}

const ACTION_LABEL: Record<string, string> = {
  admin_note: "Admin note",
  admin_escalated: "Forensic review",
  admin_proof_requested: "Proof requested",
};

export default function AdminSmeDetail() {
  const { id } = useParams<{ id: string }>();
  const detail = useCached(`admin-sme-${id}`, () => fetchSmeDetail(id ?? ""));
  const sme = detail.data;
  const [photo, setPhoto] = useState<string | null>(null);
  const eventsState = useCached(`admin-sme-events-${id}`, () => fetchSmeAudit(id ?? "", 6));
  const events: AuditRow[] = eventsState.data?.rows ?? [];
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");


  const verified = sme?.card?.holder.identityVerified;
  useEffect(() => {
    if (!id || !verified) return;
    let url: string | null = null;
    let live = true;
    fetchSmePhoto(id).then((u) => {
      url = u;
      if (live) setPhoto(u);
      else if (u) URL.revokeObjectURL(u);
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, verified]);

  const rows = useMemo(() => groupRows(sme?.verification ?? [], sme?.card?.holder.identityVerified), [sme]);

  async function send(kind: "note" | "escalate" | "proof") {
    if (!id) return;
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      await postSmeNote(id, kind, note);
      setNote("");
      setMsg(kind === "note" ? "Note saved to the audit log." : kind === "escalate" ? "Sent for forensic review (recorded in the audit log)." : "Request recorded in the audit log.");
      clearPageCache(); // the audit log changed, so every saved admin list is out of date
      eventsState.reload();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (detail.loading) {
    return (
      <AdminPage title="Loading dossier.">
        <div className="h-64 rounded-2xl bg-white/60 animate-pulse" />
      </AdminPage>
    );
  }
  if (detail.error || !sme) {
    return (
      <AdminPage title="Business not found.">
        <ErrorBox message={detail.error ?? "SME not found."} />
        <Link to="/admin/smes" className="underline font-semibold text-sm">
          Back to SME Management
        </Link>
      </AdminPage>
    );
  }

  const score = sme.score;
  const card = sme.card;
  const p = card?.passport ?? null;
  const pNo = passportNumber(p?.id);

  return (
    <AdminPage title={`${sme.businessName}.`} subtitle="Applicant dossier: verification results, source reconciliation and the passport, in one place.">
      <Link to="/admin/smes" className="inline-block text-sm font-semibold text-muted-strong hover:text-ink -mt-4 mb-6">
        ← Back to SME Management
      </Link>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Kpi label="Score" value={detail.error ? "—" : score?.excluded ? "On hold" : sme.scorePending ? "Not scored" : sme.scoreError ? "—" : String(Math.round(score?.net_score ?? 0))} sub={sme.scorePending ?? card?.score.band ?? (score?.excluded ? "Excluded from scoring" : undefined)} testId="dossier-score" />
        <Kpi label="Passport" value={sme.passportGenerated ? "Issued" : "Pending"} sub={pNo ?? undefined} />
        <Kpi label="Shared with" value={`${sme.sharedWithCount}`} sub="lender(s)" />
        <Kpi label="Verification" value={`${sme.verified}`} sub={`verified · ${sme.flagged} flagged · ${sme.unconfirmed} unconfirmed`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <div className="xl:col-span-7">
          {card ? (
            <PassportWallet label={pNo ? `${pNo} DOSSIER` : "PR-DRAFT DOSSIER"}>
              <PassportCard card={card} photoUrl={photo} />
            </PassportWallet>
          ) : (
            <Card>
              <p className="text-sm text-muted-strong">This business has no owner profile yet, so there is no passport card to show.</p>
            </Card>
          )}
        </div>

        <aside className="xl:col-span-5 bg-white rounded-3xl border border-line p-6 sm:p-7" data-testid="dossier-summary">
          <h2 className="font-display text-xl font-bold leading-snug">Audit Assessment &amp; Source Reconciliation Summary</h2>
          <p className="text-xs text-muted-strong mt-1 mb-5">
            {pNo ? `Passport ID: ${pNo} · ` : ""}
            {sme.businessName} · {location(card?.business.address ?? null)}
          </p>
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.key} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-sm font-semibold">{r.title}</span>
                  <span className="block text-xs text-muted-strong mt-0.5">{r.line}</span>
                </div>
                <Chip tone={r.tone}>{r.label}</Chip>
              </li>
            ))}
          </ul>

          <div className="mt-6">
            <span className="block text-sm font-semibold mb-2">Admin Notes / Audit Log</span>
            <ul className="rounded-xl border border-line bg-card-soft divide-y divide-line mb-3 max-h-48 overflow-auto" data-testid="dossier-events">
              {events.length === 0 && <li className="px-3.5 py-3 text-xs text-muted-strong">Nothing recorded for this business yet.</li>}
              {events.map((e, i) => (
                <li key={i} className="px-3.5 py-2.5 text-xs">
                  <span className="font-mono text-[10px] text-muted">{when(e.at)}</span>
                  <span className="mx-1.5 px-1.5 py-0.5 rounded bg-line/60 font-semibold">{ACTION_LABEL[e.action] ?? e.action.replace(/_/g, " ")}</span>
                  <span className="text-muted-strong">{e.detail}</span>
                </li>
              ))}
            </ul>
            <label htmlFor="admin-note" className="sr-only">
              Note
            </label>
            <textarea
              id="admin-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Write an audit note…"
              className="w-full px-4 py-3 rounded-xl bg-white border border-line text-sm focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10"
            />
          </div>

          <div className="mt-4">
            <span className="block text-sm font-semibold mb-2">Action Panel</span>
            {msg && (
              <p role="status" className="mb-2 text-xs text-[#13693b] font-semibold" data-testid="dossier-msg">
                ✓ {msg}
              </p>
            )}
            {err && <ErrorBox message={err} />}
            {p ? (
              <Link to={`/verify/${p.id}`} className="w-full inline-flex items-center justify-center px-4 py-3 rounded-xl bg-lime text-ink text-sm font-bold border border-ink/10 hover:bg-lime-strong mb-2.5" data-testid="dossier-verify">
                Check this passport publicly →
              </Link>
            ) : (
              <span className="w-full inline-flex items-center justify-center px-4 py-3 rounded-xl bg-line/50 text-muted text-sm font-semibold mb-2.5">No passport issued yet</span>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" disabled={busy} onClick={() => send("escalate")} className="px-4 py-3 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black disabled:opacity-50" data-testid="dossier-escalate">
                Send for forensic review
              </button>
              <button type="button" disabled={busy} onClick={() => send("proof")} className="px-4 py-3 rounded-xl bg-white border border-line text-ink text-sm font-semibold hover:border-ink disabled:opacity-50" data-testid="dossier-proof">
                Request more proof
              </button>
            </div>
            <button type="button" disabled={busy || !note.trim()} onClick={() => send("note")} className="mt-2.5 w-full px-4 py-2.5 rounded-xl border border-line text-sm font-semibold hover:border-ink disabled:opacity-40" data-testid="dossier-save-note">
              Save note
            </button>
            <p className="font-mono text-[10px] text-muted mt-3 leading-relaxed">
              Everything here is recorded in the audit log. The business is not notified automatically.
              {p ? ` Passport fingerprint: ${p.chainStatus === "anchored" ? "anchored on Base Sepolia" : p.chainStatus === "pending" ? "being written to Base Sepolia" : p.chainStatus === "failed" ? "blockchain write failed" : "not on a blockchain in this environment"}.` : ""}
            </p>
          </div>
        </aside>
      </div>

      {score?.excluded && (
        <div className="mt-8 rounded-2xl bg-bad/10 border border-bad/30 p-5" data-testid="excluded-card">
          <strong className="block text-sm">Excluded from scoring</strong>
          <p className="text-sm mt-1">{score.exclusion_reason}</p>
        </div>
      )}
      {sme.scoreError && <ErrorBox message={sme.scoreError} />}

      {score && !score.excluded && (
        <section className="mt-8" data-testid="score-breakdown">
          <h2 className="font-display text-2xl font-extrabold tracking-tight mb-1">Score breakdown.</h2>
          <p className="text-sm text-muted-strong mb-4">Admin only. Never shown to the business.</p>
          <DarkCard className="mb-4 !p-6">
            <Mono className="!text-white/50">HOW THE SCORE IS BUILT</Mono>
            <p className="mt-2 text-sm text-white/80">
              Model score <strong className="text-lime">{score.base_score}</strong>, industry (macro) adjustment{" "}
              <strong className="text-lime">
                {score.macro_adjustment >= 0 ? "+" : ""}
                {score.macro_adjustment}
              </strong>
              , final score after the top-end calibration (no score reaches 100) <strong className="text-lime">{score.net_score}</strong>.
            </p>
          </DarkCard>
          <Table head={["Factor", "Points", "Detail"]}>
            {score.reasons.map((r, i) => (
              <tr key={i}>
                <td className="px-4 py-2.5 font-medium">{r.factor}</td>
                <td className={`px-4 py-2.5 font-mono ${r.contribution >= 0 ? "text-[#13693b]" : "text-[#b13a1c]"}`}>
                  {r.contribution >= 0 ? "+" : ""}
                  {r.contribution}
                </td>
                <td className="px-4 py-2.5 text-muted-strong">{r.detail}</td>
              </tr>
            ))}
            {score.macro_reasons.map((r, i) => (
              <tr key={"m" + i}>
                <td className="px-4 py-2.5 font-medium">Macro: {r.label}</td>
                <td className="px-4 py-2.5 font-mono">
                  {r.points >= 0 ? "+" : ""}
                  {r.points}
                </td>
                <td className="px-4 py-2.5 text-muted-strong">{r.note}</td>
              </tr>
            ))}
          </Table>
        </section>
      )}

      <section className="mt-8">
        <h2 className="font-display text-2xl font-extrabold tracking-tight mb-4">Data sources.</h2>
        <Table head={["Source", "Status", "Connected"]}>
          {sme.dataSources.map((s) => (
            <tr key={s.sourceType}>
              <td className="px-4 py-2.5 font-medium">{s.sourceType === "tally" ? "Tally (simulated)" : SOURCE_NAME[s.sourceType] ?? s.sourceType}</td>
              <td className="px-4 py-2.5">
                <Chip tone={s.status === "connected" ? "ok" : "neutral"}>{s.status.replace("_", " ")}</Chip>
              </td>
              <td className="px-4 py-2.5 text-muted-strong">{s.connectedAt ? parseTs(s.connectedAt)?.toLocaleDateString("en-IN") ?? "—" : "—"}</td>
            </tr>
          ))}
        </Table>
      </section>

      <section className="mt-8" data-testid="verification-records">
        <h2 className="font-display text-2xl font-extrabold tracking-tight mb-1">Verification records.</h2>
        <p className="text-sm text-muted-strong mb-4">Every record we checked for this business, with anything that needs attention first.</p>
        <AdminRecordList results={sme.verification} />
      </section>
    </AdminPage>
  );
}
