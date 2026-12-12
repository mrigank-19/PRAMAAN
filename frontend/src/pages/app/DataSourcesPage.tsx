import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Shell from "./Shell";
import { connectSource, DataSource, fetchDataSources } from "../../lib/dataSources";
import {
  ACCEPTED,
  checkFile,
  Checklist,
  ChecklistItem,
  confirmDocument,
  deleteDocument,
  DOC_TYPE_LABEL,
  DocType,
  editDocument,
  fetchChecklist,
  fetchDocumentFile,
  fetchDocuments,
  resyncSource,
  uploadDocument,
  UploadedDoc,
} from "../../lib/documents";
import { parseTs } from "../../lib/format";
import { refreshShellInfo } from "../../lib/session";
import { cachedFetch, peekCache } from "../../lib/pageCache";
import { errorMessage } from "../../lib/useAsync";
import { EASE } from "../landing/shared";

const SOURCES: Record<string, { name: string; channel: string; trust: string; required?: boolean; optional?: boolean }> = {
  bank: { name: "Bank (Account Aggregator)", channel: "Account Aggregator", trust: "High trust", required: true },
  gst: { name: "GST Filings", channel: "Direct GST API", trust: "High trust", required: true },
  invoices: { name: "Invoices (e-Invoice)", channel: "e-Invoice portal", trust: "High trust", required: true },
  shipping: { name: "Shipments & e-Way Bills", channel: "e-Way bill portal", trust: "High trust", required: true },
  utility: { name: "Utility Bills", channel: "Bill upload", trust: "Lower trust", optional: true },
  marketplace: { name: "Marketplace Sales", channel: "Amazon / Flipkart seller accounts", trust: "High trust", optional: true },
  tally: { name: "Accounting Software (Tally)", channel: "Tally export", trust: "Medium trust" },
};

const STATUS_CHIP: Record<UploadedDoc["status"], { label: string; cls: string }> = {
  extracted: { label: "Extracted", cls: "bg-ok/15 text-ink" },
  needs_review: { label: "Needs review", cls: "bg-warn/20 text-ink" },
  verified: { label: "Verified", cls: "bg-ok/15 text-ink" },
  rejected: { label: "Rejected", cls: "bg-bad/15 text-ink" },
};

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function ago(iso: string | null): string {
  if (!iso) return "never";
  const t = parseTs(iso)?.getTime();
  if (t == null) return "—";
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function niceDate(iso: string): string {
  const d = parseTs(iso);
  return !d ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function SourceTile({ s, busy, onConnect, onResync }: { s: DataSource; busy: boolean; onConnect: () => void; onResync: () => void }) {
  const meta = SOURCES[s.sourceType] ?? { name: s.sourceType, channel: "", trust: "" };
  const connected = s.status === "connected";
  return (
    <div className="rounded-2xl bg-white/[0.04] border border-line-dark px-4 py-3.5 flex items-center justify-between gap-3" data-testid={`source-${s.sourceType}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <span className="text-sm font-semibold text-white">{meta.name}</span>
          <span
            className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded ${
              connected ? "bg-ok/20 text-[#7be0a5]" : s.status === "pending" ? "bg-warn/20 text-[#ffc966]" : "bg-white/10 text-white/60"
            }`}
            data-testid="source-status"
          >
            {connected ? "Connected" : s.status === "pending" ? "Pending sync" : "Not connected"}
          </span>
          {!connected && meta.required && <span className="font-mono text-[10px] text-lime">REQUIRED</span>}
        </div>
        <span className="block text-[11px] text-white/50 truncate">
          {connected ? `Last sync: ${ago(s.lastSyncedAt ?? s.connectedAt)} · ${meta.trust}` : meta.channel}
        </span>
      </div>
      <button
        type="button"
        onClick={connected ? onResync : onConnect}
        disabled={busy}
        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50 ${
          connected ? "border-line-dark text-white/80 hover:border-white/40 hover:text-white" : "bg-lime text-ink border-lime hover:bg-lime-strong"
        }`}
        data-testid="source-action"
      >
        {busy ? "Working…" : connected ? "Resync" : "Connect"}
      </button>
    </div>
  );
}

function DocPreview({ doc, url }: { doc: UploadedDoc; url: string | null }) {
  if (doc.contentType.startsWith("image/") && url) {
    return <img src={url} alt={`Preview of ${doc.fileName}`} className="w-full h-full object-cover" />;
  }
  const f = doc.extracted;
  return (
    <div className="w-full h-full bg-white p-3 text-[7px] leading-tight text-ink/80 font-sans" aria-hidden="true">
      <div className="flex justify-between mb-2">
        <span className="font-bold text-[8px]">{doc.docType === "bank_statement" ? "BANK STATEMENT" : DOC_TYPE_LABEL[doc.docType].toUpperCase()}</span>
        <span className="font-mono">{f?.number ?? ""}</span>
      </div>
      <div className="h-px bg-line mb-1.5" />
      <div className="space-y-1">
        <div className="flex justify-between"><span className="text-muted">Party</span><span>{f?.party ?? "—"}</span></div>
        <div className="flex justify-between"><span className="text-muted">Date</span><span>{f?.date ?? "—"}</span></div>
      </div>
      <div className="mt-2 space-y-1">
        {[0.5, 0.3, 0.2].map((w, i) => (
          <div key={i} className="flex justify-between gap-2">
            <span className="h-1 bg-line rounded" style={{ width: `${w * 100}%` }} />
            <span className="h-1 w-6 bg-line rounded" />
          </div>
        ))}
      </div>
      <div className="h-px bg-line my-1.5" />
      <div className="flex justify-between font-bold"><span>Total</span><span>{f ? rupees(f.amount) : "—"}</span></div>
    </div>
  );
}

function ExtractionPanel({ doc, onChanged }: { doc: UploadedDoc; onChanged: (d: UploadedDoc) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const f = doc.extracted;
  const [form, setForm] = useState({ party: "", amount: "", date: "", number: "" });

  useEffect(() => {
    let live = true;
    let made: string | null = null;
    setUrl(null);
    if (doc.contentType.startsWith("image/") && doc.status !== "rejected") {
      fetchDocumentFile(doc.id).then((u) => {
        made = u;
        if (live) setUrl(u);
        else if (u) URL.revokeObjectURL(u);
      });
    }
    setEditing(false);
    setError("");
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [doc.id, doc.contentType, doc.status]);

  function startEdit() {
    if (!f) return;
    setForm({ party: f.party, amount: String(f.amount), date: f.date, number: f.number });
    setEditing(true);
  }

  async function run(fn: () => Promise<UploadedDoc>) {
    setBusy(true);
    setError("");
    try {
      onChanged(await fn());
      setEditing(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const partyLabel = doc.docType === "purchase_order" ? "Buyer (PO from)" : ["bank_statement", "gst_return", "utility_bill"].includes(doc.docType) ? "Account holder" : "Buyer";

  return (
    <div className="flex flex-col sm:flex-row gap-4" data-testid="extraction">
      <div className="w-full sm:w-[150px] h-[180px] sm:h-[150px] rounded-xl border border-line overflow-hidden shrink-0 bg-card-soft">
        {doc.status === "rejected" ? (
          <div className="w-full h-full flex items-center justify-center text-xs text-muted p-3 text-center">Could not read this file</div>
        ) : (
          <DocPreview doc={doc} url={url} />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs text-muted-strong truncate" title={doc.fileName}>
            {DOC_TYPE_LABEL[doc.docType]} · {doc.fileName}
          </span>
          <span className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded ${STATUS_CHIP[doc.status].cls}`}>{STATUS_CHIP[doc.status].label}</span>
        </div>
        {doc.status === "rejected" && <p className="text-sm text-ink">{doc.note}. Upload a clear PDF or photo instead.</p>}
        {f && !editing && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 mb-4">
            <div>
              <span className="block text-[11px] text-muted">{partyLabel}</span>
              <span className="block text-sm font-semibold" data-testid="ext-party">{f.party}</span>
            </div>
            <div>
              <span className="block text-[11px] text-muted">Amount</span>
              <span className="block text-sm font-semibold tabular-nums" data-testid="ext-amount">{rupees(f.amount)}</span>
            </div>
            <div>
              <span className="block text-[11px] text-muted">Date</span>
              <span className="block text-sm font-semibold">{niceDate(f.date)}</span>
            </div>
            <div>
              <span className="block text-[11px] text-muted">Reference</span>
              <span className="block text-sm font-semibold font-mono">{f.number}</span>
            </div>
            <div className="col-span-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md bg-ok/10 text-ink" data-testid="ext-accuracy">
                <span className="text-ok" aria-hidden="true">✓</span> Read accuracy: {f.accuracy}%
                {f.matchesYourRecords ? " · matches your invoice records" : ""}
              </span>
            </div>
          </div>
        )}
        {editing && (
          <form
            className="grid grid-cols-2 gap-2.5 mb-4"
            onSubmit={(e) => {
              e.preventDefault();
              const amount = Number(form.amount.replace(/[,₹\s]/g, ""));
              if (!form.party.trim() || !amount || amount <= 0) {
                setError("Enter the party name and a valid amount.");
                return;
              }
              run(() => editDocument(doc.id, { party: form.party.trim(), amount, date: form.date, number: form.number.trim() }));
            }}
            data-testid="edit-form"
          >
            {(
              [
                ["party", partyLabel, "text"],
                ["amount", "Amount (₹)", "text"],
                ["date", "Date", "date"],
                ["number", "Reference", "text"],
              ] as const
            ).map(([k, label, type]) => (
              <label key={k} className="block">
                <span className="block text-[11px] text-muted mb-1">{label}</span>
                <input
                  type={type}
                  value={form[k]}
                  onChange={(e) => setForm((s) => ({ ...s, [k]: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-line text-sm focus:outline-none focus:border-ink"
                  name={k}
                />
              </label>
            ))}
            <div className="col-span-2 flex gap-2 mt-1">
              <button type="submit" disabled={busy} className="px-3.5 py-2 rounded-lg bg-ink text-white text-xs font-semibold disabled:opacity-50">
                Save changes
              </button>
              <button type="button" onClick={() => setEditing(false)} className="px-3.5 py-2 rounded-lg border border-line text-xs font-semibold">
                Cancel
              </button>
            </div>
            <p className="col-span-2 text-[11px] text-muted">Changed details go to our team for a quick check.</p>
          </form>
        )}
        {error && (
          <p role="alert" className="mb-3 text-xs px-3 py-2 rounded-lg bg-bad/10 border border-bad/30">
            {error}
          </p>
        )}
        {!editing && f && (doc.status === "extracted" || doc.status === "needs_review") && (
          <div className="flex flex-wrap gap-2">
            {doc.status === "extracted" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => confirmDocument(doc.id))}
                className="px-3.5 py-2 rounded-lg bg-lime text-ink text-xs font-bold border border-ink/10 hover:bg-lime-strong disabled:opacity-50"
                data-testid="confirm-doc"
              >
                Confirm Extracted Data
              </button>
            )}
            <button type="button" onClick={startEdit} className="px-3.5 py-2 rounded-lg border border-line text-xs font-semibold hover:border-ink" data-testid="edit-doc">
              Edit Fields
            </button>
          </div>
        )}
        {doc.status === "needs_review" && !editing && <p className="mt-2 text-[11px] text-muted">{doc.note}</p>}
        {doc.status === "verified" && <p className="text-xs text-muted-strong">You confirmed these details {ago(doc.reviewedAt)}.</p>}
      </div>
    </div>
  );
}

function ChecklistRow({ item, onAction, busy }: { item: ChecklistItem; onAction: (i: ChecklistItem) => void; busy: boolean }) {
  const icon =
    item.status === "done" ? (
      <span className="w-4 h-4 rounded-full border-[1.5px] border-ok text-ok text-[9px] flex items-center justify-center font-bold">✓</span>
    ) : item.status === "review" ? (
      <span className="w-4 h-4 rounded-full border-[1.5px] border-info text-info text-[9px] flex items-center justify-center font-bold">•</span>
    ) : (
      <span className="w-4 h-4 rounded-full border-[1.5px] border-warn text-warn text-[9px] flex items-center justify-center font-bold">!</span>
    );
  const actionLabel =
    item.action?.kind === "connect" ? "Connect" : item.action?.kind === "upload" ? "Upload" : item.action?.kind === "review" ? "Review" : null;
  return (
    <li className="flex items-center justify-between gap-3 py-2" data-testid="checklist-item">
      <span className="flex items-center gap-2.5 text-[13px] min-w-0">
        {icon}
        <span className="min-w-0">
          <span className="font-medium text-ink">{item.label}</span>
          <span className="text-muted"> · {item.detail}</span>
        </span>
      </span>
      {actionLabel && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onAction(item)}
          className="shrink-0 px-2.5 py-1 rounded-md border border-line text-[11px] font-semibold hover:border-ink disabled:opacity-50"
        >
          {actionLabel}
        </button>
      )}
    </li>
  );
}

export default function DataSourcesPage() {
  const [sources, setSources] = useState<DataSource[] | null>(() => peekCache<DataSource[]>("ds-sources"));
  const [docs, setDocs] = useState<UploadedDoc[] | null>(() => peekCache<UploadedDoc[]>("ds-docs"));
  const [checklist, setChecklist] = useState<Checklist | null>(() => peekCache<Checklist>("ds-checklist"));
  const [selected, setSelected] = useState<string | null>(null);
  const [busySource, setBusySource] = useState<string | null>(null);
  const [uploading, setUploading] = useState(0);
  const [docType, setDocType] = useState<DocType | "">("");
  const [pending, setPending] = useState<{ docType: DocType | null; reference: string | null } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const loadChecklist = useCallback(() => cachedFetch("ds-checklist", fetchChecklist).then(setChecklist).catch((e) => setError(errorMessage(e))), []);

  useEffect(() => {
    cachedFetch("ds-sources", fetchDataSources).then(setSources).catch((e) => setError(errorMessage(e)));
    cachedFetch("ds-docs", fetchDocuments).then(setDocs).catch((e) => setError(errorMessage(e)));
    loadChecklist();
  }, [loadChecklist]);

  const selectedDoc = useMemo(() => {
    if (!docs || docs.length === 0) return null;
    return docs.find((d) => d.id === selected) ?? docs.find((d) => d.status === "extracted") ?? docs[0];
  }, [docs, selected]);

  async function sourceAction(type: string, connected: boolean) {
    setBusySource(type);
    setError("");
    try {
      setSources(connected ? await resyncSource(type) : await connectSource(type));
      refreshShellInfo(); // data changed: the passport and top bar must not serve a stale cached copy
      if (!connected) loadChecklist();
      setNotice(connected ? `${SOURCES[type]?.name ?? type} is up to date.` : `${SOURCES[type]?.name ?? type} connected.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusySource(null);
    }
  }

  async function handleFiles(list: FileList | File[], preset?: { docType: DocType | null; reference: string | null } | null) {
    const files = Array.from(list);
    setError("");
    setNotice("");
    const problems = files.map(checkFile).filter(Boolean) as string[];
    const ok = files.filter((f) => !checkFile(f));
    if (problems.length) setError(problems.join(" "));
    if (ok.length === 0) return;
    setUploading(ok.length);
    let last: UploadedDoc | null = null;
    for (const f of ok) {
      try {
        last = await uploadDocument(f, preset?.docType ?? (docType || null), preset?.reference ?? null);
        const added = last;
        setDocs((d) => [added, ...(d ?? [])]);
      } catch (e) {
        setError((prev) => (prev ? prev + " " : "") + `${f.name}: ${errorMessage(e)}`);
      }
      setUploading((n) => n - 1);
    }
    if (last) {
      setSelected(last.id);
      setNotice(last.status === "rejected" ? "" : `Read ${ok.length === 1 ? last.fileName : `${ok.length} files`}. Check the details and confirm.`);
    }
    loadChecklist();
    refreshShellInfo();
  }

  function onChecklistAction(item: ChecklistItem) {
    if (!item.action) return;
    if (item.action.kind === "connect" && item.action.source) {
      sourceAction(item.action.source, false);
    } else if (item.action.kind === "upload") {
      setPending({ docType: item.action.docType, reference: item.action.reference });
      fileRef.current?.click();
    } else if (item.action.kind === "review" && item.action.reference) {
      setSelected(item.action.reference);
      document.getElementById("extraction-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function onDocChanged(d: UploadedDoc) {
    setDocs((list) => (list ?? []).map((x) => (x.id === d.id ? d : x)));
    loadChecklist();
    refreshShellInfo();
  }

  async function remove(id: string) {
    setError("");
    try {
      setDocs(await deleteDocument(id));
      refreshShellInfo();
      if (selected === id) setSelected(null);
      loadChecklist();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const connectedCount = sources?.filter((s) => s.status === "connected").length ?? 0;
  const items = checklist?.items ?? [];

  return (
    <Shell step={4} title="Data Sources Hub & Documents." subtitle="Connected direct data feeds and verified business documentation.">
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPTED}
        multiple
        className="hidden"
        data-testid="file-input"
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files, pending);
          setPending(null);
          e.target.value = "";
        }}
      />

      {(error || notice) && (
        <div
          role={error ? "alert" : "status"}
          className={`mb-5 px-4 py-3 rounded-xl text-sm flex justify-between gap-4 ${error ? "bg-bad/10 border border-bad/30" : "bg-ok/10 border border-ok/30"}`}
          data-testid={error ? "ds-error" : "ds-notice"}
        >
          <span>{error || notice}</span>
          <button type="button" aria-label="Dismiss" className="font-bold" onClick={() => (error ? setError("") : setNotice(""))}>
            ×
          </button>
        </div>
      )}

      <section className="bg-ink-dark text-white rounded-3xl p-5 sm:p-6 mb-6" aria-labelledby="hub-title" data-testid="sources-hub">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
          <div>
            <h2 id="hub-title" className="font-mono text-[12px] tracking-widest text-white/80 mb-1">
              DATA SOURCES HUB
            </h2>
            <p className="text-xs text-white/50">Connect direct, verifiable channels to keep your passport current.</p>
          </div>
          {checklist && (
            <div className="flex gap-5 text-xs" data-testid="hub-stats">
              <span>
                <span className="block font-display text-xl font-bold text-lime tabular-nums">
                  {checklist.progress.completed}/{checklist.progress.total}
                </span>
                <span className="text-white/50">checks done</span>
              </span>
              <span>
                <span className="block font-display text-xl font-bold tabular-nums">{checklist.verifiedRecords.toLocaleString("en-IN")}</span>
                <span className="text-white/50">records verified</span>
              </span>
              <span>
                <span className="block font-display text-xl font-bold tabular-nums">{connectedCount}</span>
                <span className="text-white/50">sources live</span>
              </span>
            </div>
          )}
        </div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {!sources && [0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-[62px] rounded-2xl bg-white/5 animate-pulse" />)}
          {sources?.map((s) => (
            <SourceTile
              key={s.sourceType}
              s={s}
              busy={busySource === s.sourceType}
              onConnect={() => sourceAction(s.sourceType, false)}
              onResync={() => sourceAction(s.sourceType, true)}
            />
          ))}
          {sources && (
            <button
              type="button"
              onClick={() => {
                setPending(null);
                fileRef.current?.click();
              }}
              className="rounded-2xl border border-dashed border-white/20 px-4 py-3.5 text-left hover:border-lime/60 transition-colors"
            >
              <span className="block text-sm font-semibold text-white">Upload documents</span>
              <span className="block text-[11px] text-white/50">{docs?.length ?? 0} uploaded · PDF, PNG or JPG</span>
            </button>
          )}
        </div>
        <p className="mt-4 text-[11px] text-white/40">Connections in this demo use synthetic data. Tally and marketplace sources are simulated and don't change your score.</p>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-3xl border border-line p-5 sm:p-6" aria-labelledby="drop-title">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 id="drop-title" className="text-base font-semibold">
              Document Drop Zone &amp; Uploads
            </h2>
            <label className="text-xs text-muted-strong flex items-center gap-2">
              Type
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocType | "")}
                className="px-2 py-1 rounded-lg border border-line bg-white text-xs text-ink"
                data-testid="doc-type"
              >
                <option value="">Auto-detect</option>
                {(Object.keys(DOC_TYPE_LABEL) as DocType[]).map((k) => (
                  <option key={k} value={k}>
                    {DOC_TYPE_LABEL[k]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              setPending(null);
              fileRef.current?.click();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed px-4 py-7 text-center cursor-pointer transition-colors ${
              dragging ? "border-ink bg-lime/30" : "border-lime-strong bg-lime/10 hover:bg-lime/20"
            }`}
            data-testid="drop-zone"
          >
            <svg viewBox="0 0 24 24" className="w-6 h-6 mx-auto mb-2 text-ink" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="block text-sm text-ink">{uploading > 0 ? `Reading ${uploading} file${uploading === 1 ? "" : "s"}…` : "Drag & drop purchase orders, tax invoices, or bank statements here"}</span>
            <span className="block text-xs text-muted mt-1">(PDF, PNG or JPG up to 10 MB) · or click to choose</span>
          </div>

          <ul className="mt-4 divide-y divide-line" data-testid="doc-list">
            {docs && docs.length === 0 && <li className="py-4 text-sm text-muted-strong text-center">No documents yet.</li>}
            <AnimatePresence initial={false}>
              {docs?.map((d) => (
                <motion.li
                  key={d.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: EASE }}
                  className={`group flex items-center gap-3 py-2.5 px-2 -mx-2 rounded-lg cursor-pointer ${selectedDoc?.id === d.id ? "bg-section" : "hover:bg-card-soft"}`}
                  onClick={() => setSelected(d.id)}
                  data-testid="doc-row"
                >
                  <span className="flex-1 min-w-0 text-[13px] text-ink truncate" title={d.fileName}>
                    {d.fileName.replace(/\.(pdf|png|jpe?g)$/i, "")}
                  </span>
                  <span className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded ${STATUS_CHIP[d.status].cls}`} data-testid="doc-status">
                    {STATUS_CHIP[d.status].label}
                  </span>
                  <span className="w-[110px] text-right text-xs text-muted-strong truncate">
                    {d.status === "rejected" ? "Unreadable file" : `Trust: ${d.trust[0].toUpperCase()}${d.trust.slice(1)}`}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${d.fileName}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(d.id);
                    }}
                    className="text-muted hover:text-bad text-sm px-1 opacity-60 group-hover:opacity-100"
                    data-testid="doc-remove"
                  >
                    ×
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>

        <section id="extraction-card" className="bg-white rounded-3xl border border-line p-5 sm:p-6 scroll-mt-6" aria-labelledby="ocr-title">
          <h2 id="ocr-title" className="text-base font-semibold mb-4">
            OCR Extraction &amp; Missing Checklist
          </h2>
          {selectedDoc ? (
            <ExtractionPanel doc={selectedDoc} onChanged={onDocChanged} />
          ) : (
            <p className="text-sm text-muted-strong rounded-xl bg-card-soft border border-line p-4">
              Upload an invoice, purchase order or statement. We read the key details so you only need to check them.
            </p>
          )}
          <div className="border-t border-line mt-5 pt-3">
            <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-1">WHAT'S STILL NEEDED</span>
            {!checklist && <div className="h-16 rounded-lg bg-section animate-pulse mt-2" />}
            {checklist && (
              <ul data-testid="checklist">
                {items.map((i) => (
                  <ChecklistRow key={i.key} item={i} onAction={onChecklistAction} busy={busySource !== null || uploading > 0} />
                ))}
                {items.every((i) => i.status === "done") && (
                  <li className="py-2 text-[13px] text-ok font-semibold" data-testid="checklist-clear">
                    Nothing missing. Your records are complete.
                  </li>
                )}
              </ul>
            )}
            {checklist && checklist.awaitingMatch > 0 && (
              <p className="mt-2 text-[11px] text-muted">
                {checklist.awaitingMatch} record{checklist.awaitingMatch === 1 ? " is" : "s are"} waiting for a matching payment or shipment.
              </p>
            )}
          </div>
        </section>
      </div>
    </Shell>
  );
}
