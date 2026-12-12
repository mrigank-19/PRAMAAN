import { ReactNode, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { EASE, Reveal, useStartFlow } from "./shared";

function Row({ title, sub, pill, pillTone = "ok", tone = "plain" }: { title: string; sub?: string; pill: string; pillTone?: "ok" | "lime" | "warn" | "plain"; tone?: "plain" | "warn" | "lime" }) {
  const box = {
    plain: "bg-ink-dark border-line-dark",
    warn: "bg-warn/10 border-warn/40",
    lime: "bg-ink-dark border-lime/50",
  }[tone];
  const pillCls = {
    ok: "bg-ok/20 text-ok",
    lime: "bg-lime text-ink",
    warn: "bg-warn text-ink",
    plain: "bg-white/10 text-white",
  }[pillTone];
  return (
    <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${box}`}>
      <div>
        <span className={`font-bold block ${tone === "warn" ? "text-warn" : "text-white"}`}>{title}</span>
        {sub && <span className="text-white/50 text-[11px]">{sub}</span>}
      </div>
      <span className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap ${pillCls}`}>{pill}</span>
    </div>
  );
}

type Step = { title: string; desc: string; badge: string; stageTitle: string; visual: ReactNode };

const STEPS: Step[] = [
  {
    title: "01. Connect your bank, GST and records",
    desc: "Complete a DigiLocker identity check and connect your bank (Account Aggregator), GST and invoice records in a few minutes, with your consent.",
    badge: "STEP 01 • DATA SOURCES",
    stageTitle: "Connect Account Aggregator, GSTN & Tally",
    visual: (
      <>
        <Row title="Bank (Account Aggregator)" sub="Synced 2h ago" pill="Connected" />
        <Row title="GST filings (GSTR-1 & 3B)" sub="24 months on time" pill="Connected" />
        <Row title="DigiLocker owner KYC" sub="PAN & GSTIN matched" pill="Verified" pillTone="lime" />
      </>
    ),
  },
  {
    title: "02. Find and close information gaps",
    desc: "PRAMAAN flags missing e-Way bills, unconfirmed invoices and records that don't line up, before any lender sees your passport.",
    badge: "STEP 02 • INFORMATION GAPS",
    stageTitle: "Spot missing proof before you apply",
    visual: (
      <>
        <Row title="Gap 1: Missing e-Way bill (INV-392)" sub="Add the transport receipt" pill="Resolve" pillTone="warn" tone="warn" />
        <Row title="Gap 2: Invoice without a bank credit" sub="INV-417 • ₹1.15L" pill="Review" pillTone="plain" />
        <Row title="Verification progress" pill="7 / 8 done" pillTone="lime" />
      </>
    ),
  },
  {
    title: "03. Share your passport with lenders",
    desc: "Pick the lenders who can see your passport. They can check it is genuine against Base Sepolia, without ever getting your raw bank statements.",
    badge: "STEP 03 • SHARING & CONSENT",
    stageTitle: "Share once, revoke any time",
    visual: (
      <>
        <div className="p-4 rounded-2xl bg-ink-dark border border-line-dark flex items-center justify-between gap-3">
          <div>
            <span className="text-white/50 text-[10px] block">DIGITAL BUSINESS PASSPORT</span>
            <span className="text-white font-bold text-sm">PRM-7731-A09</span>
            <span className="text-ok text-[11px] block mt-1">Shared with Northbridge Bank</span>
          </div>
          <span className="px-3 py-2 rounded-xl bg-lime text-ink font-bold whitespace-nowrap">Revoke any time</span>
        </div>
        <Row title="Raw bank statements" pill="Never shared" pillTone="plain" />
      </>
    ),
  },
  {
    title: "04. Compare lenders that fit you",
    desc: "See which banks and NBFCs match your profile, with an indicative rate. Apply in one click. The lender decides on its own systems.",
    badge: "STEP 04 • LENDER MATCHING",
    stageTitle: "Lenders ranked by how well you fit",
    visual: (
      <>
        <Row title="Northbridge Bank (best fit)" sub="92% match • working capital" pill="~10.4% p.a." pillTone="lime" tone="lime" />
        <Row title="Anchor Commercial Bank" sub="86% match • term loan" pill="~10.9% p.a." pillTone="plain" />
        <Row title="Vertex NBFC" sub="81% match • invoice finance" pill="~11.8% p.a." pillTone="plain" />
      </>
    ),
  },
];

export default function Workflow() {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const { go } = useStartFlow();
  const s = STEPS[active];

  return (
    <section id="how-it-works" className="py-20 sm:py-28 px-4 sm:px-6 bg-white border-t border-line">
      <div className="max-w-6xl mx-auto">
        <Reveal className="max-w-3xl mb-12">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-strong mb-3">Workflow</p>
          <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Get verified fast. And never stop moving.
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <Reveal className="lg:col-span-5 space-y-2">
            {STEPS.map((step, i) => {
              const open = i === active;
              return (
                <button
                  key={step.title}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-expanded={open}
                  className={`w-full text-left p-5 rounded-2xl border transition-colors duration-200 ${
                    open ? "border-line bg-section" : "border-transparent hover:border-line"
                  }`}
                  data-testid={`workflow-step-${i}`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${open ? "bg-ink" : "bg-line"}`} />
                    <h3 className={`font-bold text-base ${open ? "text-ink" : "text-muted"}`}>{step.title}</h3>
                  </div>
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.p
                        initial={reduce ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={reduce ? undefined : { height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: EASE }}
                        className="text-sm text-muted-strong leading-relaxed pl-5 overflow-hidden"
                      >
                        <span className="block pt-2">{step.desc}</span>
                      </motion.p>
                    )}
                  </AnimatePresence>
                </button>
              );
            })}
          </Reveal>

          <Reveal delay={0.08} className="lg:col-span-7">
            <div className="bg-canvas text-white rounded-3xl border border-line-dark p-6 sm:p-8 min-h-[420px] flex flex-col justify-between">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: EASE }}
                  data-testid="workflow-stage"
                >
                  <span className="inline-block px-3 py-1 rounded-lg bg-lime/15 text-lime font-mono text-xs font-semibold mb-4">{s.badge}</span>
                  <h3 className="font-display text-2xl font-extrabold tracking-tight mb-6">{s.stageTitle}</h3>
                  <div className="space-y-3 font-mono text-xs">{s.visual}</div>
                </motion.div>
              </AnimatePresence>
              <div className="pt-5 mt-6 border-t border-line-dark flex items-center justify-between font-mono text-xs text-white/50">
                <span>Step 0{active + 1} of 04</span>
                <button type="button" onClick={go} className="text-lime hover:underline">
                  Start your passport →
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
