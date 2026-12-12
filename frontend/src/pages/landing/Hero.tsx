import { FormEvent, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { isValidGstin, savePrefillGstin } from "../../lib/prefill";
import { ArrowIcon, EASE, useStartFlow, useToast } from "./shared";

const DEMO_GSTIN = "29ABCDE1234F1Z5";

type Chip = { text: string; tag?: string; tone: "solid" | "soft" | "dark" | "lime"; tagTone?: "ok" | "warn" };

const ROW_1: Chip[] = [
  { text: "₹4,20,000", tag: "VERIFIED", tone: "solid", tagTone: "ok" },
  { text: "₹18,20,000 • ESCROW", tone: "soft" },
  { text: "+₹12,85,000", tag: "AA SYNC", tone: "dark" },
  { text: "₹9,50,000 • E-WAY CONFIRMED", tone: "soft" },
  { text: "₹6,50,000", tag: "GST MATCHED", tone: "solid", tagTone: "ok" },
  { text: "₹24,40,000 • TALLY LEDGER", tone: "soft" },
  { text: "₹3,10,000", tag: "3 SOURCES", tone: "solid", tagTone: "ok" },
];

const ROW_2: Chip[] = [
  { text: "₹7,25,000 • INV-2026-401", tone: "soft" },
  { text: "+₹4,18,500", tag: "BUYER CONFIRMED", tone: "lime" },
  { text: "₹35,00,000 • WORKING CAPITAL", tone: "soft" },
  { text: "₹11,60,000", tag: "1 GAP RESOLVED", tone: "solid", tagTone: "warn" },
  { text: "₹15,00,000 • INFLOW STEADY", tone: "soft" },
  { text: "₹8,40,000", tag: "SENT TO LENDER", tone: "solid", tagTone: "ok" },
];

const BOTTOM: string[] = [
  "[ANCHOR] Base Sepolia 0x7f3a…c91e",
  "[PASSPORT] 7 / 8 checks verified",
  "[SEASONAL] Oct–Nov peak captured",
  "[CONSENT] 2 lenders • revocable",
  "[MATCH] Northbridge Bank • 92% fit",
];

function ChipView({ c }: { c: Chip }) {
  const base = "px-3.5 py-1.5 rounded-xl whitespace-nowrap";
  const tone = {
    solid: "bg-white border border-line text-ink font-semibold",
    soft: "bg-white/75 border border-line text-muted",
    dark: "bg-ink text-lime font-semibold",
    lime: "bg-lime/60 border border-ink/15 text-ink font-semibold",
  }[c.tone];
  const tagColor = c.tone === "dark" ? "text-white/75" : c.tagTone === "warn" ? "text-warn" : c.tagTone === "ok" ? "text-ok" : "";
  return (
    <span className={`${base} ${tone}`}>
      {c.text}
      {c.tag && <span className={`ml-1 ${tagColor}`}>• {c.tag}</span>}
    </span>
  );
}

function Band({ chips, direction }: { chips: Chip[]; direction: "left" | "right" }) {
  return (
    <div className={`pm-marquee ${direction === "left" ? "pm-marquee-left" : "pm-marquee-right"} gap-3.5 font-mono text-xs`}>
      {[0, 1].map((copy) => (
        <div key={copy} className="flex items-center gap-3.5 shrink-0">
          {chips.map((c, i) => (
            <ChipView key={i} c={c} />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { go, signedIn } = useStartFlow();
  const toast = useToast();
  const [gstin, setGstin] = useState("");
  const [error, setError] = useState("");

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const scale = useTransform(scrollYProgress, [0, 0.85], [1, 0.945]);
  const opacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.15]);

  function handleMint(e: FormEvent) {
    e.preventDefault();
    const value = gstin.trim().toUpperCase();
    if (value && !isValidGstin(value)) {
      setError("That doesn't look like a GSTIN. It has 15 characters, like 29ABCDE1234F1Z5.");
      return;
    }
    setError("");
    if (value && !signedIn) savePrefillGstin(value);
    go();
  }

  function fillDemo() {
    setGstin(DEMO_GSTIN);
    setError("");
    toast("Loaded a demo GSTIN. Press Mint Passport to start.");
  }

  return (
    <section
      ref={ref}
      id="top"
      className="relative min-h-screen pt-28 pb-16 sm:pt-32 sm:pb-20 pm-grid-bg flex flex-col justify-between overflow-hidden"
    >
      <motion.div
        style={reduce ? undefined : { y, scale, opacity }}
        className="w-full flex-1 flex flex-col justify-center origin-top"
      >
        <div className="pm-vignette select-none pointer-events-none space-y-3 mb-10 sm:mb-12 overflow-hidden" aria-hidden="true">
          <Band chips={ROW_1} direction="right" />
          <Band chips={ROW_2} direction="left" />
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center relative z-10">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-line mb-7"
          >
            <span className="w-2 h-2 shrink-0 rounded-full bg-ok pm-pulse" aria-hidden="true" />
            <span className="font-mono text-[11px] sm:text-xs font-semibold tracking-wider text-muted-strong uppercase">
              Digital Business Passport • Closing the credit information gap
            </span>
          </motion.div>

          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.08 }}
            className="font-display text-4xl sm:text-6xl md:text-[72px] font-extrabold tracking-[-0.035em] text-ink leading-[1.02] mb-6"
          >
            Proof over paperwork.
            <br />
            <span className="text-muted">Verifiable trust for MSMEs.</span>
          </motion.h1>

          <motion.p
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.16 }}
            className="max-w-2xl mx-auto text-base sm:text-lg text-muted-strong leading-relaxed mb-9"
          >
            Bridge data gaps, reconcile invoices across 5 sources, and mint a tamper-proof credit passport without exposing
            raw statements.
          </motion.p>

          <motion.form
            onSubmit={handleMint}
            initial={reduce ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.24 }}
            className="max-w-xl mx-auto bg-white p-2 rounded-2xl border border-ink/15 shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-3"
            data-testid="hero-form"
          >
            <label className="flex-1 flex items-center px-3.5" htmlFor="hero-gstin">
              <span className="font-mono text-xs font-semibold text-muted mr-2.5 select-none">GSTIN</span>
              <input
                id="hero-gstin"
                value={gstin}
                onChange={(e) => {
                  setGstin(e.target.value);
                  if (error) setError("");
                }}
                placeholder="29ABCDE1234F1Z5 (optional)"
                maxLength={15}
                autoComplete="off"
                spellCheck={false}
                className="w-full py-2.5 text-sm font-mono uppercase placeholder:normal-case text-ink focus:outline-none"
              />
            </label>
            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="px-6 py-3.5 rounded-xl bg-lime text-ink hover:bg-lime-strong font-bold text-sm transition-colors duration-150 flex items-center justify-center gap-2 shrink-0 border border-ink/10"
            >
              <span>{signedIn ? "Open My Passport" : "Mint Passport"}</span>
              <ArrowIcon />
            </motion.button>
          </motion.form>

          <p className={`text-xs mb-4 min-h-[18px] ${error ? "text-bad" : "text-transparent"}`} role={error ? "alert" : undefined} data-testid="hero-error">
            {error || "."}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted mb-12">
            <button type="button" onClick={fillDemo} className="hover:text-ink underline decoration-line underline-offset-4 transition-colors">
              Use demo GSTIN: <span className="font-mono font-semibold text-ink">{DEMO_GSTIN}</span>
            </button>
            <span className="hidden sm:inline text-line">•</span>
            <span>Account Aggregator &amp; GSTN ready</span>
            <span className="hidden sm:inline text-line">•</span>
            <span>Zero raw PDFs shared</span>
          </div>
        </div>

        <div className="pm-vignette select-none pointer-events-none overflow-hidden" aria-hidden="true">
          <div className="pm-marquee pm-marquee-slow gap-3.5 font-mono text-xs">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex items-center gap-3.5 shrink-0">
                {BOTTOM.map((t, i) => (
                  <span key={i} className="px-3.5 py-1.5 rounded-xl bg-white border border-line text-muted-strong whitespace-nowrap">
                    {t}
                    {i === 0 && <span className="ml-1 text-ok font-semibold">✓ INTACT</span>}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
