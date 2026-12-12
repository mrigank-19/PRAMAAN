import { ReactNode, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { EASE, Reveal, useToast } from "./shared";

function Card({ children, title, text, delay }: { children: ReactNode; title: string; text: string; delay: number }) {
  return (
    <Reveal delay={delay} className="h-full">
      <motion.div
        whileHover={{ y: -3 }}
        transition={{ duration: 0.2, ease: EASE }}
        className="h-full bg-white rounded-3xl border border-line p-5 sm:p-7 flex flex-col gap-6"
      >
        <div className="flex-1">{children}</div>
        <div>
          <h3 className="font-display text-xl font-bold tracking-tight mb-2">{title}</h3>
          <p className="text-sm text-muted-strong leading-relaxed">{text}</p>
        </div>
      </motion.div>
    </Reveal>
  );
}

/* ---- Card 1: invoice timeline ---- */
const TIMELINE = [
  ["1. Tally invoice issued", "✓ Matched"],
  ["2. Bank credit (AA)", "✓ ₹4.20L credited"],
  ["3. Shipment / e-Way bill", "✓ EWB-90214"],
  ["4. GSTR-1 filing entry", "✓ Filed on time"],
  ["5. Buyer confirmation", "✓ Signed receipt"],
];

function InvoiceTimeline() {
  const [done, setDone] = useState(TIMELINE.length);
  const timers = useRef<number[]>([]);

  const clear = () => timers.current.forEach((t) => window.clearTimeout(t));
  useEffect(() => clear, []);

  function replay() {
    clear();
    setDone(0);
    timers.current = TIMELINE.map((_, i) => window.setTimeout(() => setDone(i + 1), 320 * (i + 1)));
  }

  return (
    <div className="bg-card-soft rounded-2xl border border-line p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4 gap-3">
        <div className="font-mono text-xs">
          <span className="text-muted block">#INV-2026-401</span>
          <span className="font-bold text-ink text-sm">₹4,20,000</span>
        </div>
        <button
          type="button"
          onClick={replay}
          className="px-3 py-1.5 rounded-lg border border-line bg-white hover:border-ink text-xs font-semibold transition-colors"
          data-testid="replay-timeline"
        >
          ↻ Replay sync
        </button>
      </div>
      <div className="space-y-2 font-mono text-xs">
        {TIMELINE.map(([step, label], i) => {
          const ok = i < done;
          return (
            <div key={step} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-line">
              <span className="flex items-center gap-2.5 text-ink">
                <span className={`w-2.5 h-2.5 rounded-full transition-colors duration-200 ${ok ? "bg-ok" : "bg-line"}`} />
                {step}
              </span>
              <span className={ok ? "text-ok font-semibold" : "text-muted"}>{ok ? label : "Checking…"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---- Card 2: verification checklist ---- */
const CHECKS = ["Account", "Business details", "Identity (DigiLocker)", "Bank (AA)", "GST filings", "Invoices", "Shipping (e-Way)", "Utility bills"];
const VERIFIED_COUNT = 7;

function VerificationChecklist() {
  const toast = useToast();
  const [shown, setShown] = useState(VERIFIED_COUNT);
  const [running, setRunning] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  function run() {
    timers.current.forEach((t) => window.clearTimeout(t));
    setRunning(true);
    setShown(0);
    timers.current = Array.from({ length: VERIFIED_COUNT }, (_, i) => window.setTimeout(() => setShown(i + 1), 180 * (i + 1)));
    timers.current.push(
      window.setTimeout(() => {
        setRunning(false);
        toast("Check finished: 7 of 8 verified. Utility bills still need connecting.");
      }, 180 * (VERIFIED_COUNT + 1)),
    );
  }

  return (
    <div className="bg-card-soft rounded-2xl border border-line p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4 gap-3">
        <span
          className={`font-mono text-xs font-bold px-3 py-1 rounded-lg ${running ? "bg-warn/15 text-ink" : "bg-ok/15 text-ink"}`}
          data-testid="verify-badge"
        >
          {running ? `Checking ${shown} / 8…` : `✓ ${VERIFIED_COUNT} / 8 verified`}
        </span>
        <button
          type="button"
          onClick={run}
          disabled={running}
          className="px-3 py-1.5 rounded-lg border border-line bg-white hover:border-ink text-xs font-semibold transition-colors disabled:opacity-50"
        >
          ▶ Run check
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
        {CHECKS.map((c, i) => {
          const pending = i >= VERIFIED_COUNT;
          const ok = !pending && i < shown;
          return (
            <div key={c} className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-line">
              <span
                className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${
                  ok ? "bg-ok text-white" : pending && !running ? "bg-warn/20 text-ink" : "bg-line text-muted"
                }`}
              >
                {ok ? "✓" : pending && !running ? "!" : ""}
              </span>
              <span className={ok ? "text-ink" : "text-muted"}>{c}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---- Card 3: seasonal inflow chart ---- */
const BARS = [45, 38, 28, 25, 42, 52, 88, 96, 60, 48, 50, 58];

function SeasonalChart() {
  const [mode, setMode] = useState<"normal" | "stress">("normal");
  const stress = mode === "stress";

  return (
    <div className="bg-canvas rounded-2xl border border-line-dark p-4 sm:p-5 text-white">
      <div className="flex items-start justify-between mb-4 gap-3">
        <div>
          <span className="font-mono text-[10px] text-white/50 block">SEASONAL INFLOW VS EMI</span>
          <span className={`font-mono text-sm font-bold ${stress ? "text-warn" : "text-lime"}`} data-testid="seasonal-readout">
            {stress ? "Stress −20% • Jun–Jul need watching" : "Inflow covers EMI in 10 of 12 months"}
          </span>
        </div>
        <div className="flex gap-1 bg-white/5 p-1 rounded-lg font-mono text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => setMode("normal")}
            aria-pressed={!stress}
            className={`px-2.5 py-1 rounded-md transition-colors ${!stress ? "bg-lime text-ink font-bold" : "text-white/70 hover:text-white"}`}
          >
            Normal
          </button>
          <button
            type="button"
            onClick={() => setMode("stress")}
            aria-pressed={stress}
            className={`px-2.5 py-1 rounded-md transition-colors ${stress ? "bg-warn text-ink font-bold" : "text-white/70 hover:text-white"}`}
          >
            Stress (−20%)
          </button>
        </div>
      </div>
      <svg viewBox="0 0 360 120" className="w-full h-auto" role="img" aria-label="Monthly inflow bars against a fixed EMI line">
        {[30, 70, 110].map((y) => (
          <line key={y} x1="0" y1={y} x2="360" y2={y} stroke="#2A2A2A" strokeWidth="1" />
        ))}
        {BARS.map((h, i) => {
          const height = stress ? h * 0.8 : h;
          const peak = i === 6 || i === 7;
          const lean = stress && (i === 2 || i === 3);
          return (
            <motion.rect
              key={i}
              x={10 + i * 29}
              width="16"
              rx="4"
              initial={false}
              animate={{ y: 110 - height, height }}
              transition={{ duration: 0.4, ease: EASE }}
              fill={peak ? "#EBFA52" : lean ? "#F0A020" : "#3A3A3A"}
            />
          );
        })}
        <line x1="8" y1="76" x2="350" y2="76" stroke="#FF6B4A" strokeWidth="1.5" strokeDasharray="4 4" />
      </svg>
      <div className="flex justify-between font-mono text-[10px] text-white/50 mt-2">
        <span>Apr • Jun (lean)</span>
        <span>Oct–Nov peak</span>
        <span>Mar</span>
      </div>
    </div>
  );
}

/* ---- Card 4: lender access toggles ---- */
const LENDERS = ["Northbridge Bank", "Vertex NBFC", "Capital Trust Bank"];

function AccessToggles() {
  const toast = useToast();
  const [on, setOn] = useState<boolean[]>([true, true, false]);
  const count = on.filter(Boolean).length;

  function toggle(i: number) {
    const next = on.map((v, j) => (j === i ? !v : v));
    setOn(next);
    toast(next[i] ? `${LENDERS[i]} can now view your passport.` : `Access removed for ${LENDERS[i]}. Logged in your audit trail.`);
  }

  return (
    <div className="bg-card-soft rounded-2xl border border-line p-4 sm:p-5">
      <div className="flex items-center justify-between mb-4">
        <span className="font-mono text-[10px] text-muted">LENDERS WITH ACCESS</span>
        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-lime text-ink" data-testid="access-count">
          {count} lender{count === 1 ? "" : "s"} can view
        </span>
      </div>
      <div className="space-y-2">
        {LENDERS.map((l, i) => (
          <div key={l} className="flex items-center justify-between p-3 rounded-xl bg-white border border-line">
            <span className="text-sm font-medium text-ink">{l}</span>
            <button
              type="button"
              role="switch"
              aria-checked={on[i]}
              aria-label={`Share with ${l}`}
              onClick={() => toggle(i)}
              className={`relative w-10 h-6 rounded-full transition-colors duration-200 ${on[i] ? "bg-ink" : "bg-line"}`}
            >
              <motion.span
                layout
                transition={{ duration: 0.2, ease: EASE }}
                className={`absolute top-1 w-4 h-4 rounded-full ${on[i] ? "bg-lime right-1" : "bg-white left-1"}`}
              />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between p-3 rounded-xl bg-white border border-line font-mono text-[11px] gap-2">
        <div>
          <span className="text-muted block text-[10px]">PASSPORT FINGERPRINT</span>
          <span className="text-ink font-semibold">0x94b2…e81a</span>
        </div>
        <span className="text-ok font-semibold">✓ Anchored on Base Sepolia</span>
      </div>
    </div>
  );
}

export default function FeatureGrid() {
  return (
    <section id="feature-grid" className="py-20 sm:py-28 px-4 sm:px-6 bg-section">
      <div className="max-w-6xl mx-auto">
        <Reveal className="max-w-3xl mb-12">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-strong mb-3">Information gap system</p>
          <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Credit underwriting’s been a black box. Now, it’s verifiable.
          </h2>
        </Reveal>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card
            delay={0}
            title="Close information gaps automatically"
            text="Every invoice is cross-checked across 5 independent trails. Missing buyer sign-offs or e-Way bills are flagged straight away, so you can fix them before you apply."
          >
            <InvoiceTimeline />
          </Card>
          <Card
            delay={0.08}
            title="See your verification, step by step"
            text="Know exactly which records are verified and which are still missing. Nothing is hidden, and you decide what to connect."
          >
            <VerificationChecklist />
          </Card>
          <Card
            delay={0}
            title="Seasonal cash flow, understood"
            text="Lenders see verified month-by-month inflows, festive peaks and lean months included, instead of one annual number that hides the pattern."
          >
            <SeasonalChart />
          </Card>
          <Card
            delay={0.08}
            title="Share only with lenders you choose"
            text="Send your passport to the lenders you pick and take access back at any time. Every grant and removal is written to an audit trail."
          >
            <AccessToggles />
          </Card>
        </div>
      </div>
    </section>
  );
}
