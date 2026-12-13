import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Shell from "./Shell";
import PassportShowcase from "../../components/passport/PassportShowcase";
import { APPLICATION_LABEL, applyForOffer, fetchMarketplace, Marketplace, MarketOffer } from "../../lib/marketplace";
import { clearShellInfo } from "../../lib/session";
import { errorMessage } from "../../lib/useAsync";
import { cachedFetch, peekCache } from "../../lib/pageCache";
import { EASE } from "../landing/shared";

const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const lakhs = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : rupees(n));

const TYPES = [
  { key: "all", label: "All Offers" },
  { key: "working_capital", label: "Working Capital" },
  { key: "term_loan", label: "Term Loans" },
  { key: "invoice_discounting", label: "Invoice Discounting" },
  { key: "equipment_finance", label: "Equipment Finance" },
];

const AMOUNTS = [
  { key: "all", label: "Any amount", test: () => true },
  { key: "lt10", label: "Up to ₹10L", test: (a: number) => a <= 1_000_000 },
  { key: "10to30", label: "₹10L–₹30L", test: (a: number) => a > 1_000_000 && a <= 3_000_000 },
  { key: "gt30", label: "Above ₹30L", test: (a: number) => a > 3_000_000 },
];

const TENURES = [
  { key: "all", label: "Any tenure", test: () => true },
  { key: "short", label: "Up to 12 mos", test: (m: number) => m <= 12 },
  { key: "mid", label: "13–24 mos", test: (m: number) => m > 12 && m <= 24 },
  { key: "long", label: "25–36 mos", test: (m: number) => m > 24 },
];

const SORTS: { key: string; label: string; cmp: (a: MarketOffer, b: MarketOffer) => number }[] = [
  { key: "match", label: "Best match", cmp: (a, b) => b.matchPercent - a.matchPercent || a.interestRate - b.interestRate },
  { key: "rate", label: "Lowest interest rate", cmp: (a, b) => a.interestRate - b.interestRate },
  { key: "amount", label: "Highest amount", cmp: (a, b) => b.amount - a.amount },
  { key: "emi", label: "Lowest monthly EMI", cmp: (a, b) => (a.monthlyEmi ?? Infinity) - (b.monthlyEmi ?? Infinity) },
];

function Select({ label, value, onChange, options, testId }: { label: string; value: string; onChange: (v: string) => void; options: { key: string; label: string }[]; testId?: string }) {
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none pl-3.5 pr-8 py-2 rounded-xl bg-white border border-line text-[13px] text-ink cursor-pointer hover:border-ink/40 focus:outline-none focus:border-ink"
        data-testid={testId}
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {label}: {o.label}
          </option>
        ))}
      </select>
      <svg className="absolute right-3 w-3 h-3 pointer-events-none text-ink" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
        <path d="M2 4l4 4 4-4z" />
      </svg>
    </label>
  );
}

function LenderMark({ name }: { name: string }) {
  const letters = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <span className="w-6 h-6 rounded-md bg-ink text-lime font-mono text-[10px] font-bold flex items-center justify-center shrink-0" aria-hidden="true">
      {letters}
    </span>
  );
}

function Tag({ offer }: { offer: MarketOffer }) {
  const best = offer.label === "Best fit";
  const cls = best ? "bg-lime text-ink" : offer.type === "invoice_discounting" ? "bg-warn/15 text-ink" : offer.label === "Strong match" ? "bg-ok/15 text-ink" : "bg-section text-muted-strong";
  return (
    <span className={`font-mono text-[10px] font-semibold uppercase tracking-wide px-2 py-1 rounded-md whitespace-nowrap ${cls}`}>
      {offer.label} · {offer.typeLabel}
    </span>
  );
}

function Field({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <span className="block text-[11px] text-muted">{label}</span>
      <span className="block text-sm font-semibold text-ink">{value}</span>
      {sub && <span className="block text-[11px] text-muted">{sub}</span>}
    </div>
  );
}

function OfferCard({
  offer,
  applied,
  onApply,
}: {
  offer: MarketOffer;
  applied: string | null;
  onApply: (o: MarketOffer) => void;
}) {
  const [open, setOpen] = useState(false);
  const total = offer.monthlyEmi ? offer.monthlyEmi * offer.tenureMonths : offer.amount * (1 + (offer.interestRate / 100) * (offer.tenureMonths / 12));
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.25, ease: EASE }}
      className="bg-white rounded-2xl border border-line p-5 flex flex-col"
      data-testid="offer-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3">
        <span className="flex items-center gap-2 font-semibold text-sm text-ink" data-testid="offer-lender">
          <LenderMark name={offer.lender.name} />
          <span>{offer.lender.name}</span>
        </span>
        <Tag offer={offer} />
      </div>
      <span className="font-display text-[28px] font-extrabold tracking-tight text-ink leading-none" data-testid="offer-amount">
        {rupees(offer.amount)}
      </span>
      <span className="text-xs text-muted-strong mt-1 mb-4">{offer.name}</span>

      <div className="grid grid-cols-3 gap-3 mb-3">
        <Field label="Interest" value={`${offer.interestRate}% p.a.`} sub={offer.rateType} />
        <Field label="Tenure" value={`${offer.tenureMonths} Months`} />
        <Field label="Processing fee" value={`${offer.processingFeePct}%`} />
        <Field label="Monthly EMI" value={offer.monthlyEmi ? rupees(offer.monthlyEmi) : "Invoice-backed"} />
        <div className="col-span-2">
          <Field label="Collateral" value={offer.collateral} />
        </div>
      </div>
      <p className="text-xs text-muted-strong mb-4">
        Match: <span className="font-semibold text-ink" data-testid="offer-match">{offer.matchPercent}%</span> · Based on your verified cash flow
      </p>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="overflow-hidden"
            data-testid="offer-terms"
          >
            <div className="rounded-xl bg-card-soft border border-line p-3.5 mb-4 text-xs space-y-1.5">
              <div className="flex justify-between"><span className="text-muted">Processing fee</span><span className="font-semibold">{rupees(offer.processingFee)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Total repayable (approx.)</span><span className="font-semibold">{rupees(total)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Repayment</span><span className="font-semibold text-right">{offer.repayment}</span></div>
              <div className="pt-2 mt-2 border-t border-line">
                <span className="block text-muted mb-1">Lender criteria you meet</span>
                <ul className="space-y-1">
                  {offer.criteria.map((c) => (
                    <li key={c.criterion} className="flex gap-1.5">
                      <span className="text-ok font-bold" aria-hidden="true">✓</span>
                      <span>{c.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-[11px] text-muted pt-1">Indicative terms. The lender makes the final decision on its own systems.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-2 gap-2.5 mt-auto">
        {applied ? (
          <span className="col-span-1 inline-flex items-center justify-center px-3 py-2.5 rounded-xl bg-section text-[13px] font-semibold text-muted-strong" data-testid="offer-applied">
            ✓ {applied}
          </span>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => onApply(offer)}
            className="px-3 py-2.5 rounded-xl bg-ink text-white text-[13px] font-semibold hover:bg-black transition-colors"
            data-testid="offer-apply"
          >
            Apply
          </motion.button>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="px-3 py-2.5 rounded-xl bg-white border border-line text-[13px] font-semibold text-ink hover:border-ink transition-colors"
          data-testid="offer-terms-toggle"
        >
          {open ? "Hide Terms" : "View Terms"}
        </button>
      </div>
    </motion.article>
  );
}

function ApplyDialog({
  offer,
  hasPassport,
  onClose,
  onDone,
}: {
  offer: MarketOffer;
  hasPassport: boolean;
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await applyForOffer(offer);
      onDone(`Application sent. ${offer.lender.name} has received your passport and will decide on its own systems.`);
      navigate(`/dashboard/lender-view/${offer.lender.id}?sent=1`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <motion.div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="apply-title"
        className="pm-root w-full max-w-md bg-white rounded-3xl p-6 sm:p-7"
        initial={{ y: 20, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 20, scale: 0.98 }}
        transition={{ duration: 0.2, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
        data-testid="apply-dialog"
      >
        <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-2">APPLY</span>
        <h2 id="apply-title" className="font-display text-2xl font-extrabold tracking-tight mb-1">
          {offer.lender.name}
        </h2>
        <p className="text-sm text-muted-strong mb-5">{offer.name}</p>
        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-card-soft border border-line p-4 mb-5">
          <Field label="Amount" value={rupees(offer.amount)} />
          <Field label="Interest" value={`${offer.interestRate}% p.a.`} />
          <Field label="Tenure" value={`${offer.tenureMonths} months`} />
          <Field label="Monthly EMI" value={offer.monthlyEmi ? rupees(offer.monthlyEmi) : "Invoice-backed"} />
        </div>
        {hasPassport ? (
          <p className="text-sm text-ink mb-5">
            Your verified passport will be sent to <strong>{offer.lender.name}</strong>. They make the final decision on their own systems. You can
            revoke their access later in Access &amp; Consent.{" "}
            <Link to={`/dashboard/lender-view/${offer.lender.id}`} className="font-semibold underline whitespace-nowrap" data-testid="apply-preview">
              See what they'll receive →
            </Link>
          </p>
        ) : (
          <p className="text-sm mb-5 px-4 py-3 rounded-xl bg-warn/10 border border-warn/30">
            Issue your passport first, so the lender has something to check.{" "}
            <Link to="/passport" className="font-semibold underline">
              Go to Passport
            </Link>
          </p>
        )}
        {error && (
          <p role="alert" className="mb-4 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm">
            {error}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={onClose} className="px-4 py-3 rounded-xl border border-line text-sm font-semibold hover:border-ink">
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy || !hasPassport}
            className="px-4 py-3 rounded-xl bg-lime text-ink text-sm font-bold border border-ink/10 hover:bg-lime-strong disabled:opacity-50"
            data-testid="apply-confirm"
          >
            {busy ? "Sending…" : "Send application"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function StatTile({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-line px-4 py-3 min-w-[150px]">
      <span className="block font-mono text-[10px] tracking-wider text-muted-strong uppercase">{label}</span>
      <span className="block text-[15px] font-semibold text-ink mt-1" data-testid={testId}>
        {value}
      </span>
    </div>
  );
}

export default function MarketplacePage() {
  const [data, setData] = useState<Marketplace | null>(() => peekCache<Marketplace>("marketplace"));
  const [error, setError] = useState("");
  const [type, setType] = useState("all");
  const [amount, setAmount] = useState("all");
  const [tenure, setTenure] = useState("all");
  const [sort, setSort] = useState("match");
  const [applying, setApplying] = useState<MarketOffer | null>(null);
  const [notice, setNotice] = useState("");
  const [showOthers, setShowOthers] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await cachedFetch("marketplace", fetchMarketplace)); // shows the saved copy first, then this fresh one
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const offers = data?.offers ?? [];
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: offers.length };
    for (const o of offers) c[o.type] = (c[o.type] ?? 0) + 1;
    return c;
  }, [offers]);

  const visible = useMemo(() => {
    const a = AMOUNTS.find((x) => x.key === amount)!;
    const t = TENURES.find((x) => x.key === tenure)!;
    const s = SORTS.find((x) => x.key === sort)!;
    return offers.filter((o) => (type === "all" || o.type === type) && a.test(o.amount) && t.test(o.tenureMonths)).sort(s.cmp);
  }, [offers, type, amount, tenure, sort]);

  const appliedByLender = useMemo(() => {
    const m: Record<string, string> = {};
    for (const a of data?.applications ?? []) if (!m[a.lenderId]) m[a.lenderId] = APPLICATION_LABEL[a.status] ?? a.status;
    return m;
  }, [data]);

  const totalAvailable = useMemo(() => {
    const best: Record<string, number> = {};
    for (const o of offers) best[o.lender.id] = Math.max(best[o.lender.id] ?? 0, o.amount);
    return Object.values(best).reduce((s, v) => s + v, 0);
  }, [offers]);
  const bestRate = offers.length ? Math.min(...offers.map((o) => o.interestRate)) : null;
  const strong = offers.filter((o) => o.label !== "Good match").length;

  const subtitle =
    data?.status === "ready"
      ? `${offers.length} financing offer${offers.length === 1 ? "" : "s"} matched to your verified Digital Business Passport.`
      : "Financing offers matched to your verified Digital Business Passport.";

  return (
    <Shell step={2}>
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-8">
        <div>
          <h1 className="font-display text-3xl sm:text-[40px] font-extrabold tracking-tight leading-tight mb-2">Lender Marketplace.</h1>
          <p className="text-sm text-muted-strong" data-testid="market-subtitle">
            {subtitle}
          </p>
        </div>
        {data?.status === "ready" && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="market-stats">
            <StatTile label="Total credit available" value={rupees(totalAvailable)} testId="stat-total" />
            <StatTile label="Best rate" value={bestRate != null ? `${bestRate}% p.a.` : "—"} testId="stat-rate" />
            <StatTile label="Offers received" value={`${offers.length} (${strong} strong)`} testId="stat-offers" />
            <StatTile label="Verification" value={`${data.progress.completed}/${data.progress.total} verified`} />
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="mb-6 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm">
          {error}{" "}
          <button type="button" className="underline font-semibold" onClick={load}>
            Try again
          </button>
        </div>
      )}

      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            className="mb-6 px-4 py-3 rounded-xl bg-ok/10 border border-ok/30 text-sm flex justify-between gap-4"
            data-testid="market-notice"
          >
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")} aria-label="Dismiss" className="font-bold">
              ×
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <div className="xl:col-span-8">
          {!data && !error && (
            <div className="grid sm:grid-cols-2 gap-4" aria-label="Loading offers">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[290px] rounded-2xl bg-white border border-line relative overflow-hidden">
                  <div className="absolute inset-0 pm-shimmer" />
                </div>
              ))}
            </div>
          )}

          {data?.status === "incomplete" && (
            <div className="bg-white rounded-2xl border border-line p-8 text-center" data-testid="market-incomplete">
              <span className="block font-display text-4xl font-extrabold mb-2">
                {data.progress.completed}/{data.progress.total}
              </span>
              <p className="text-sm text-muted-strong mb-5">Finish verifying your records to see lenders that fit your business.</p>
              <Link to="/connect-data" className="inline-flex px-5 py-2.5 rounded-xl bg-lime text-ink text-sm font-bold border border-ink/10">
                Finish verification →
              </Link>
            </div>
          )}

          {data?.status === "on_hold" && (
            <div className="bg-white rounded-2xl border border-line p-8 text-center" data-testid="market-on-hold">
              <span className="block font-display text-2xl font-extrabold mb-2">Offers are paused</span>
              <p className="text-sm text-muted-strong">Your score is on hold while our team reviews your records. Offers will appear once the review is done.</p>
            </div>
          )}

          {data?.status === "ready" && (
            <>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Offer type">
                  {TYPES.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={type === t.key}
                      onClick={() => setType(t.key)}
                      className={`px-3.5 py-2 rounded-full text-[13px] border transition-colors ${
                        type === t.key ? "bg-ink text-white border-ink" : "bg-white text-ink border-line hover:border-ink/40"
                      }`}
                      data-testid={`type-${t.key}`}
                    >
                      {t.label} ({counts[t.key] ?? 0})
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mb-5">
                <Select label="Loan amount" value={amount} onChange={setAmount} options={AMOUNTS} testId="filter-amount" />
                <Select label="Tenure" value={tenure} onChange={setTenure} options={TENURES} testId="filter-tenure" />
                <Select label="Sort" value={sort} onChange={setSort} options={SORTS} testId="filter-sort" />
              </div>

              {offers.length === 0 ? (
                <div className="bg-white rounded-2xl border border-line p-8 text-center text-sm text-muted-strong" data-testid="market-no-offers">
                  No lender fits your profile right now. See why below.
                </div>
              ) : visible.length === 0 ? (
                <div className="bg-white rounded-2xl border border-line p-8 text-center text-sm text-muted-strong" data-testid="no-filter-match">
                  No offers match these filters.{" "}
                  <button
                    type="button"
                    className="underline font-semibold text-ink"
                    onClick={() => {
                      setType("all");
                      setAmount("all");
                      setTenure("all");
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <motion.div layout className="grid sm:grid-cols-2 gap-4">
                  <AnimatePresence initial={false}>
                    {visible.map((o) => (
                      <OfferCard key={o.id} offer={o} applied={appliedByLender[o.lender.id] ?? null} onApply={setApplying} />
                    ))}
                  </AnimatePresence>
                </motion.div>
              )}

              {data.otherLenders.length > 0 && (
                <div className="mt-6 bg-white rounded-2xl border border-line">
                  <button
                    type="button"
                    onClick={() => setShowOthers((s) => !s)}
                    aria-expanded={showOthers}
                    className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold"
                    data-testid="others-toggle"
                  >
                    <span>
                      {data.otherLenders.length} lender{data.otherLenders.length === 1 ? "" : "s"} that don't fit yet
                    </span>
                    <span className="text-muted">{showOthers ? "Hide" : "See why"}</span>
                  </button>
                  <AnimatePresence initial={false}>
                    {showOthers && (
                      <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                        <div className="px-5 pb-5 space-y-3">
                          {data.otherLenders.map((l) => (
                            <div key={l.lender.id} className="rounded-xl border border-line p-4">
                              <div className="flex justify-between mb-2">
                                <span className="flex items-center gap-2 font-semibold text-sm">
                                  <LenderMark name={l.lender.name} />
                                  {l.lender.name}
                                </span>
                                <span className="text-xs text-muted">Match {l.matchPercent}%</span>
                              </div>
                              <ul className="space-y-1 text-xs">
                                {l.criteria.map((c) => (
                                  <li key={c.criterion} className="flex gap-1.5">
                                    <span className={c.met ? "text-ok font-bold" : "text-bad font-bold"} aria-hidden="true">
                                      {c.met ? "✓" : "✕"}
                                    </span>
                                    <span className={c.met ? "text-muted-strong" : "text-ink"}>{c.text}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </>
          )}

          {data && data.applications.length > 0 && (
            <div className="mt-6 bg-white rounded-2xl border border-line p-5" data-testid="my-applications">
              <span className="block font-mono text-[11px] tracking-wider text-muted-strong mb-3">YOUR APPLICATIONS</span>
              <ul className="divide-y divide-line">
                {data.applications.map((a, i) => (
                  <li key={i} className="flex items-center justify-between py-2.5 text-sm gap-3">
                    <span className="font-semibold">{a.lenderName}</span>
                    <span className="text-muted-strong">{lakhs(a.amount)}</span>
                    <span className="px-2 py-0.5 rounded-md bg-section text-xs font-semibold">{APPLICATION_LABEL[a.status] ?? a.status}</span>
                    <Link to={`/dashboard/lender-view/${a.lenderId}`} className="text-xs font-semibold underline whitespace-nowrap" data-testid="application-lender-view">
                      What they see →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <aside className="xl:col-span-4 xl:sticky xl:top-6">
          <PassportShowcase />
        </aside>
      </div>

      <AnimatePresence>
        {applying && data && (
          <ApplyDialog
            key={applying.id}
            offer={applying}
            hasPassport={data.hasPassport}
            onClose={() => setApplying(null)}
            onDone={(msg) => {
              setApplying(null);
              setNotice(msg);
              clearShellInfo();
              load();
            }}
          />
        )}
      </AnimatePresence>
    </Shell>
  );
}
