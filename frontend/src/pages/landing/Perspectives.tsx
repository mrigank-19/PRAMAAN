import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE, Reveal } from "./shared";

type Row = { label: string; value: string; tone?: "ok" | "warn" | "bad" | "lime" | "plain"; alert?: boolean };

type Perspective = {
  tab: string;
  tabSub: string;
  tag: string;
  headline: string;
  body: string;
  author: string;
  meta: string;
  cardLabel: string;
  cardTitle: string;
  pill: { text: string; tone: "lime" | "ok" | "bad" };
  rows: Row[];
};

const PERSPECTIVES: Perspective[] = [
  {
    tab: "01 • MSME owner",
    tabSub: "Sunrise Textiles",
    tag: "MSME OWNER • TEXTILE MANUFACTURING",
    headline: "“We got a working-capital line without handing over a single bank PDF.”",
    body:
      "Sunrise Textiles connected its bank, GST and invoice records once. PRAMAAN cross-checked 47 of 50 invoices against bank credits, GST filings and e-Way bills, then matched the business with lenders whose criteria it already meets.",
    author: "Sunrise Textiles",
    meta: "Textile manufacturing • Passport PRM-7731-A09",
    cardLabel: "CREDIBILITY PASSPORT",
    cardTitle: "Sunrise Textiles",
    pill: { text: "88 / 100 • Excellent", tone: "lime" },
    rows: [
      { label: "Avg monthly inflow", value: "₹4.20L", tone: "plain" },
      { label: "Invoices verified (3+ sources)", value: "94% (47 / 50)", tone: "ok" },
      { label: "Best lender fit", value: "Northbridge Bank • 92%", tone: "lime" },
    ],
  },
  {
    tab: "02 • Lenders",
    tabSub: "What a lender receives",
    tag: "LENDERS • WHAT THEY SEE",
    headline: "“We see verified cash flow in seconds, without storing raw statements.”",
    body:
      "When a business applies, its passport goes to the lender: score band, verified inflows and how many records were confirmed across sources. The lender then decides on its own systems.",
    author: "Northbridge Bank credit team",
    meta: "Passport received with an application",
    cardLabel: "PASSPORT CHECK",
    cardTitle: "Sunrise Textiles",
    pill: { text: "✓ Fingerprint intact", tone: "ok" },
    rows: [
      { label: "Score band", value: "Excellent", tone: "plain" },
      { label: "Verified monthly inflow", value: "₹4.20L avg", tone: "ok" },
      { label: "Raw bank PDFs shared", value: "0 files", tone: "lime" },
    ],
  },
  {
    tab: "03 • Fraud engine",
    tabSub: "Circular loop detection",
    tag: "FRAUD ENGINE • PAYMENT GRAPH",
    headline: "“Circular payment loops are caught before a lender ever sees the passport.”",
    body:
      "PRAMAAN maps who pays whom across bank records and GST data. Money that goes round in a loop is detected, and that business's score is put on hold for manual review.",
    author: "PRAMAAN payment graph",
    meta: "Runs on every data refresh",
    cardLabel: "RISK CHECK",
    cardTitle: "Apex Traders (demo)",
    pill: { text: "On hold", tone: "bad" },
    rows: [
      { label: "Circular flow (48h cycle)", value: "₹4.20L round-trip", tone: "bad", alert: true },
      { label: "e-Way bill shipment", value: "Missing proof", tone: "warn" },
      { label: "Score", value: "On hold • manual review", tone: "plain" },
    ],
  },
];

const TONE_TEXT = { ok: "text-ok", warn: "text-warn", bad: "text-bad", lime: "text-lime", plain: "text-white" };
const PILL = {
  lime: "bg-lime text-ink",
  ok: "bg-ok/20 text-ok",
  bad: "bg-bad/20 text-bad",
};

export default function Perspectives({ onLearnMore }: { onLearnMore: () => void }) {
  const [active, setActive] = useState(0);
  const [cycle, setCycle] = useState(0); // restarts the progress bar + timer on manual selection
  const reduce = useReducedMotion();
  const p = PERSPECTIVES[active];

  useEffect(() => {
    if (reduce) return;
    const t = window.setTimeout(() => setActive((a) => (a + 1) % PERSPECTIVES.length), 6000);
    return () => window.clearTimeout(t);
  }, [active, cycle, reduce]);

  useEffect(() => {
    function openLenders() {
      if (location.hash === "#lenders") select(1);
    }
    openLenders();
    window.addEventListener("hashchange", openLenders);
    return () => window.removeEventListener("hashchange", openLenders);
  }, []);

  function select(i: number) {
    setActive(i);
    setCycle((c) => c + 1);
  }

  return (
    <section id="perspectives" className="bg-canvas text-white py-20 sm:py-28 px-4 sm:px-6 border-t border-line-dark relative z-10">
      <div id="lenders" className="max-w-6xl mx-auto">
        <Reveal className="text-center max-w-3xl mx-auto mb-12">
          <p className="font-mono text-xs uppercase tracking-widest text-lime mb-3">Verifiable infrastructure</p>
          <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-8">
            Built for MSMEs and lenders closing the data gap.
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 font-mono text-xs text-white/75">
            {["Account Aggregator", "GSTN", "DigiLocker KYC", "Tally", "e-Way Bill", "Base Sepolia"].map((r, i, arr) => (
              <span key={r} className="px-3.5 py-2 rounded-xl bg-ink-dark border border-line-dark flex items-center gap-2">
                <span className={`w-1.5 h-1.5 rounded-full ${i === arr.length - 1 ? "bg-lime" : "bg-ok"}`} aria-hidden="true" />
                {r}
              </span>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.08} className="bg-ink-dark rounded-3xl border border-line-dark p-6 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center min-h-[340px]" data-testid="perspective-stage">
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: EASE }}
                className="lg:col-span-6 space-y-5"
              >
                <span className="inline-flex px-3 py-1 rounded-lg bg-lime/15 text-lime font-mono text-xs font-semibold">{p.tag}</span>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">{p.headline}</h3>
                <p className="text-white/70 leading-relaxed">{p.body}</p>
                <div className="flex items-center justify-between gap-4 pt-2">
                  <div>
                    <p className="font-semibold">{p.author}</p>
                    <p className="font-mono text-xs text-white/50">{p.meta}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onLearnMore}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold transition-colors shrink-0"
                  >
                    See how it works →
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>

            <AnimatePresence mode="wait">
              <motion.div
                key={`v${active}`}
                initial={reduce ? false : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? undefined : { opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.35, ease: EASE }}
                className="lg:col-span-6 bg-canvas rounded-2xl border border-line-dark p-5 sm:p-6"
              >
                <div className="flex items-center justify-between border-b border-line-dark pb-4 mb-4 gap-3">
                  <div>
                    <span className="font-mono text-[10px] text-white/50 block">{p.cardLabel}</span>
                    <span className="font-bold text-base text-white">{p.cardTitle}</span>
                  </div>
                  <span className={`px-3 py-1 rounded-lg font-mono text-xs font-bold whitespace-nowrap ${PILL[p.pill.tone]}`}>{p.pill.text}</span>
                </div>
                <div className="space-y-2.5 font-mono text-xs">
                  {p.rows.map((r) => (
                    <div
                      key={r.label}
                      className={`flex justify-between gap-3 p-2.5 rounded-xl bg-ink-dark border ${r.alert ? "border-bad/40" : "border-line-dark"}`}
                    >
                      <span className="text-white/60">{r.label}</span>
                      <span className={`font-bold text-right ${TONE_TEXT[r.tone ?? "plain"]}`}>{r.value}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-10 pt-6 border-t border-line-dark" role="tablist">
            {PERSPECTIVES.map((item, i) => (
              <button
                key={item.tab}
                type="button"
                role="tab"
                aria-selected={i === active}
                onClick={() => select(i)}
                className="text-left group"
                data-testid={`perspective-tab-${i}`}
              >
                <div className="h-0.5 w-full bg-line-dark rounded-full overflow-hidden mb-3">
                  {i === active && <div key={`${active}-${cycle}`} className="h-full bg-lime pm-progress" />}
                </div>
                <p className={`font-mono text-xs ${i === active ? "text-white" : "text-white/50 group-hover:text-white/80"}`}>{item.tab}</p>
                <p className={`text-sm font-semibold ${i === active ? "text-white" : "text-white/40 group-hover:text-white/70"}`}>{item.tabSub}</p>
              </button>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
