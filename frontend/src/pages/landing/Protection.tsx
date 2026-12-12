import { FormEvent, ReactNode, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { CountUp, EASE, Reveal, useToast } from "./shared";

const METRICS = [
  { target: 94, prefix: "", suffix: "%", label: "Invoices multi-source verified" },
  { target: 3, prefix: "", suffix: "x", label: "Faster credit turnaround" },
  { target: 1240, prefix: "₹", suffix: " Cr+", label: "Cash flow reconciled" },
  { target: 0, prefix: "", suffix: "%", label: "Raw statement exposure" },
];

function ProtectCard({ children, title, text, delay }: { children: ReactNode; title: string; text: string; delay: number }) {
  return (
    <Reveal delay={delay} className="h-full">
      <motion.div
        whileHover={{ y: -3 }}
        transition={{ duration: 0.2, ease: EASE }}
        className="h-full bg-ink-dark rounded-3xl border border-line-dark p-5 sm:p-6 flex flex-col gap-6"
      >
        <div className="flex-1">{children}</div>
        <div>
          <h4 className="font-display text-lg font-bold mb-2">{title}</h4>
          <p className="text-sm text-white/60 leading-relaxed">{text}</p>
        </div>
      </motion.div>
    </Reveal>
  );
}

function Triangulation() {
  return (
    <div className="space-y-4 font-mono text-xs">
      <div className="flex items-center gap-3">
        <span className="w-20 text-white/50 shrink-0 whitespace-nowrap">5 sources</span>
        <div className="flex-1 h-8 rounded-lg bg-lime flex items-center px-3 text-ink font-bold">98% trust</div>
        <span className="text-white shrink-0">PRAMAAN</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="w-20 text-white/50 shrink-0 whitespace-nowrap">1 PDF</span>
        <div className="w-1/3 h-8 rounded-lg bg-white/10 flex items-center px-3 text-white/70">Tamperable</div>
        <span className="text-white/50 ml-auto shrink-0">Legacy</span>
      </div>
    </div>
  );
}

/** Real check: sends the visitor to the public /verify page for that passport ID. */
function TamperCheck() {
  const navigate = useNavigate();
  const [id, setId] = useState("");
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = id.trim();
    if (!value) {
      setError("Paste a passport ID first.");
      return;
    }
    navigate(`/verify/${encodeURIComponent(value)}`);
  }

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="tamper-form">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-white/50">PUBLIC TAMPER CHECK</span>
        <span aria-hidden="true">🔒</span>
      </div>
      <input
        value={id}
        onChange={(e) => {
          setId(e.target.value);
          setError("");
        }}
        placeholder="Paste a passport ID…"
        aria-label="Passport ID"
        className="w-full px-3 py-2 rounded-xl bg-canvas border border-line-dark font-mono text-xs text-white focus:outline-none focus:border-lime"
      />
      <motion.button
        type="submit"
        whileTap={{ scale: 0.97 }}
        className="w-full py-2 rounded-xl bg-lime text-ink hover:bg-lime-strong font-mono text-xs font-bold transition-colors"
      >
        Verify on Base Sepolia
      </motion.button>
      <p className={`font-mono text-[11px] ${error ? "text-bad" : "text-white/50"}`} role={error ? "alert" : undefined}>
        {error || "No login needed. Opens the public verification page."}
      </p>
    </form>
  );
}

function ConsentDemo() {
  const toast = useToast();
  const [active, setActive] = useState([true, true]);
  const names = ["Northbridge Bank", "Vertex NBFC"];

  function toggle(i: number) {
    const now = !active[i];
    setActive(active.map((v, j) => (j === i ? now : v)));
    toast(now ? `Access restored for ${names[i]}.` : `Access revoked for ${names[i]}. Logged in the audit trail.`);
  }

  return (
    <div className="space-y-3">
      <span className="font-mono text-[10px] text-white/50">ACTIVE LENDER PERMISSIONS</span>
      {names.map((n, i) => (
        <div key={n} className="flex items-center justify-between p-3 rounded-xl bg-canvas border border-line-dark gap-3">
          <div>
            <span className="text-sm font-semibold block">{n}</span>
            <span className={`text-[10px] font-mono ${active[i] ? "text-ok" : "text-bad"}`} data-testid={`consent-status-${i}`}>
              {active[i] ? "Active • can view passport" : "Revoked • logged"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => toggle(i)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
              active[i] ? "bg-bad/15 text-bad hover:bg-bad hover:text-white" : "bg-white/10 text-white/80 hover:bg-white/20"
            }`}
          >
            {active[i] ? "Revoke" : "Re-grant"}
          </button>
        </div>
      ))}
    </div>
  );
}

export default function Protection() {
  return (
    <section id="protection" className="bg-canvas text-white py-20 sm:py-28 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <Reveal className="max-w-3xl mb-14">
          <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-5">
            You’re building a business to stand the test of time.
          </h2>
          <p className="text-white/60 text-lg leading-relaxed">
            Tamper-proof passports and multi-source checks protect both genuine MSMEs and the lenders who back them.
          </p>
        </Reveal>

        <Reveal className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-20">
          {METRICS.map((m) => (
            <div key={m.label} className="p-5 rounded-2xl border border-line-dark">
              <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums whitespace-nowrap text-lime mb-2">
                {m.prefix}
                <CountUp target={m.target} />
                {m.suffix}
              </p>
              <p className="text-sm text-white/60">{m.label}</p>
            </div>
          ))}
        </Reveal>

        <Reveal className="max-w-3xl mb-10">
          <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mb-3">
            Standard PDF checks stop short. PRAMAAN goes further.
          </h3>
          <p className="text-white/60">Payment-graph fraud checks, public tamper verification and instant consent revocation, built in.</p>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <ProtectCard
            delay={0}
            title="5-source triangulation"
            text="Cross-checks bank (AA), GST, Tally, e-Way bills and buyer confirmations to catch circular loops and duplicate invoices automatically."
          >
            <Triangulation />
          </ProtectCard>
          <ProtectCard
            delay={0.08}
            title="Tamper-proof passport"
            text="Anyone can check a passport without logging in. If a single digit was changed, its fingerprint no longer matches the one recorded on Base Sepolia."
          >
            <TamperCheck />
          </ProtectCard>
          <ProtectCard
            delay={0.16}
            title="Controls at your fingertips"
            text="Decide which lenders can view your passport and revoke access instantly. Every change is recorded."
          >
            <ConsentDemo />
          </ProtectCard>
        </div>
      </div>
    </section>
  );
}
