import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowIcon, EASE, useStartFlow } from "./shared";

const LINKS = [
  { href: "#perspectives", label: "Platform" },
  { href: "#feature-grid", label: "Information Gaps" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#protection", label: "For Lenders" },
];

export default function Navbar({ onSandbox }: { onSandbox: () => void }) {
  const { go, label, signedIn } = useStartFlow();
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed top-0 inset-x-0 z-50 px-4 sm:px-6 pt-3.5" data-testid="landing-nav">
      <nav className="max-w-7xl mx-auto bg-white/95 backdrop-blur-xl text-ink rounded-2xl px-4 sm:px-6 py-3 flex items-center justify-between border border-line shadow-[0_8px_30px_rgba(22,22,22,0.06)]">
        <a href="#top" className="flex items-center gap-2.5 group" aria-label="PRAMAAN home">
          <span className="w-8 h-8 rounded-lg bg-lime text-ink flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
            <ArrowIcon />
          </span>
          <span className="font-display font-extrabold tracking-tight text-base sm:text-lg text-ink">PRAMAAN</span>
        </a>

        <div className="hidden lg:flex items-center gap-1 bg-ink/[0.03] p-1 rounded-xl border border-line">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-muted-strong hover:text-ink hover:bg-white transition-colors duration-150"
            >
              {l.label}
            </a>
          ))}
          <button
            type="button"
            onClick={onSandbox}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-ink hover:bg-white transition-colors duration-150 inline-flex items-center gap-1.5"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-ok" aria-hidden="true" />
            Sandbox
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3">
          {!signedIn && (
            <Link
              to="/login"
              className="hidden sm:inline-block px-3 py-2 rounded-xl text-xs font-semibold text-muted-strong hover:text-ink transition-colors duration-150"
            >
              Log in
            </Link>
          )}
          <motion.button
            type="button"
            onClick={go}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-lime text-ink hover:bg-lime-strong transition-colors duration-150 border border-ink/10"
          >
            <span>{label}</span>
            <ArrowIcon className="w-3.5 h-3.5" />
          </motion.button>
          <button
            type="button"
            className="lg:hidden w-9 h-9 rounded-xl border border-line flex items-center justify-center text-ink"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
              {open ? (
                <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="lg:hidden max-w-7xl mx-auto mt-2 bg-white rounded-2xl border border-line p-2 shadow-lg"
            data-testid="mobile-menu"
          >
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="block px-4 py-3 rounded-xl text-sm font-medium text-ink hover:bg-section"
              >
                {l.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSandbox();
              }}
              className="w-full text-left px-4 py-3 rounded-xl text-sm font-semibold text-ink hover:bg-section"
            >
              Sandbox
            </button>
            {!signedIn && (
              <Link to="/login" className="block px-4 py-3 rounded-xl text-sm font-medium text-muted-strong hover:bg-section">
                Log in
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
