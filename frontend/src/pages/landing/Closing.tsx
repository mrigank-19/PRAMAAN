import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowIcon, Reveal, useStartFlow } from "./shared";

type FooterLink = { label: string; to?: string; href?: string; sandbox?: boolean };

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: "SME platform",
    links: [
      { label: "Data Sources", to: "/connect-data" },
      { label: "Verification Centre", to: "/connect-data" },
      { label: "My Passport", to: "/passport" },
      { label: "Access & Consent", to: "/sharing" },
    ],
  },
  {
    title: "For lenders",
    links: [
      { label: "Check a passport", to: "/verify" },
      { label: "What lenders see", href: "#perspectives" },
      { label: "How matching works", href: "#how-it-works" },
    ],
  },
  {
    title: "Trust & verification",
    links: [
      { label: "Public tamper check", href: "#protection" },
      { label: "Fraud sandbox", sandbox: true },
      { label: "Consent controls", href: "#protection" },
    ],
  },
];

export default function Closing({ onSandbox }: { onSandbox: () => void }) {
  const { go, label } = useStartFlow();

  return (
    <section className="bg-section px-4 sm:px-6 pt-20 sm:pt-28 pb-10">
      <div className="max-w-6xl mx-auto">
        <Reveal className="bg-lime text-ink rounded-[28px] p-8 sm:p-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-20">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight mb-4">
              Credit underwriting, redesigned from the ground up.
            </h2>
            <p className="text-ink/75 text-base sm:text-lg">
              Build your verified passport, check one as a lender, or try to fool the fraud engine in the sandbox.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <motion.button
              type="button"
              onClick={go}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-ink text-white font-bold text-sm"
            >
              {label} <ArrowIcon />
            </motion.button>
            <motion.button
              type="button"
              onClick={onSandbox}
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="px-6 py-3.5 rounded-xl border border-ink/25 hover:border-ink text-ink font-bold text-sm transition-colors"
            >
              Try to cheat PRAMAAN
            </motion.button>
          </div>
        </Reveal>

        <footer className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10 border-b border-line">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="font-mono text-xs uppercase tracking-widest text-muted-strong mb-4">{col.title}</p>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.to ? (
                      <Link to={l.to} className="text-ink hover:underline underline-offset-4">
                        {l.label}
                      </Link>
                    ) : l.sandbox ? (
                      <button type="button" onClick={onSandbox} className="text-ink hover:underline underline-offset-4">
                        {l.label}
                      </button>
                    ) : (
                      <a href={l.href} className="text-ink hover:underline underline-offset-4">
                        {l.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="col-span-2 md:col-span-1">
            <p className="font-display font-extrabold text-lg mb-3">PRAMAAN</p>
            <p className="text-sm text-muted-strong mb-4">Digital Business Passport infrastructure for Indian MSMEs and the lenders who serve them.</p>
            <span className="inline-block font-mono text-[11px] px-2.5 py-1 rounded-lg border border-line text-muted-strong">
              Base Sepolia • Account Aggregator
            </span>
          </div>
        </footer>
        <div className="flex flex-col sm:flex-row justify-between gap-2 pt-6 text-xs text-muted">
          <span>© 2026 PRAMAAN. All names, figures and offers shown are synthetic demonstration data.</span>
          <span className="font-mono">Passport fingerprints anchored on Base Sepolia testnet</span>
        </div>
      </div>
    </section>
  );
}
