import { InputHTMLAttributes, ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowIcon, EASE } from "../landing/shared";

const POINTS = [
  { k: "01", t: "Connect bank, GST and invoice records once, with your consent." },
  { k: "02", t: "We cross-check them so lenders can trust what they see." },
  { k: "03", t: "Share your passport only with lenders you pick. Revoke any time." },
];

const ADMIN_POINTS = [
  { k: "01", t: "Review every business's verification results and source reconciliation." },
  { k: "02", t: "Track lending, risk and the loan book across the platform." },
  { k: "03", t: "Audit consent and see the blockchain anchor status in one ledger." },
];

/** Two-panel page used by sign-up and log-in (new PRAMAAN design). `admin` swaps the brand panel's wording. */
export default function AuthLayout({ title, subtitle, children, footer, admin = false }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode; admin?: boolean }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = "#F6F6F3";
    return () => {
      document.body.style.background = prev;
    };
  }, []);

  return (
    <div className="pm-root min-h-screen grid grid-cols-1 lg:grid-cols-2" data-testid="auth-page">
      {/* Left: brand panel (desktop only) */}
      <aside className="hidden lg:flex flex-col justify-between bg-canvas text-white p-12 relative overflow-hidden">
        <div className="absolute inset-0 pm-grid-bg-dark pointer-events-none" aria-hidden="true" />
        <Link to="/" className="relative flex items-center gap-2.5 w-fit" aria-label="PRAMAAN home">
          <span className="w-8 h-8 rounded-lg bg-lime text-ink flex items-center justify-center">
            <ArrowIcon />
          </span>
          <span className="font-display font-extrabold tracking-tight text-lg">PRAMAAN</span>
        </Link>

        <div className="relative max-w-md">
          <p className="font-mono text-xs uppercase tracking-widest text-lime mb-4">{admin ? "Admin Portal" : "Digital Business Passport"}</p>
          <h2 className="font-display text-4xl xl:text-5xl font-extrabold tracking-tight leading-[1.05] mb-10">
            {admin ? "Audit with evidence." : "Proof over paperwork."}
          </h2>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24, rotate: -2 }}
            animate={{ opacity: 1, y: 0, rotate: -2 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}
            className="relative rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur-md p-6 mb-10 shadow-2xl"
            aria-hidden="true"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <span className="font-mono text-[10px] text-white/50 block">{admin ? "NETWORK NODE" : "PASSPORT"}</span>
                <span className="font-bold">{admin ? "Auditor view" : "Your business"}</span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-lime text-ink font-mono text-[11px] font-bold">{admin ? "Admin" : "Verified"}</span>
            </div>
            <div className="space-y-2 font-mono text-xs">
              {(admin
                ? [
                    ["Verification queue", "✓ Reviewed"],
                    ["Loan book", "✓ Tracked"],
                    ["Consent ledger", "✓ Auditable"],
                  ]
                : [
                    ["Bank (AA)", "✓ Connected"],
                    ["GST filings", "✓ Connected"],
                    ["Invoices matched", "✓ 3+ sources"],
                  ]
              ).map(([a, b]) => (
                <div key={a} className="flex justify-between p-2.5 rounded-xl bg-canvas/60 border border-white/10">
                  <span className="text-white/60">{a}</span>
                  <span className="text-ok font-semibold">{b}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 font-mono text-[10px] text-white/40">FINGERPRINT ANCHORED ON BASE SEPOLIA</div>
          </motion.div>

          <ul className="space-y-4">
            {(admin ? ADMIN_POINTS : POINTS).map((p) => (
              <li key={p.k} className="flex gap-4">
                <span className="font-mono text-xs text-lime pt-0.5">{p.k}</span>
                <span className="text-sm text-white/70 leading-relaxed">{p.t}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/40">All names and figures in this demo are synthetic.</p>
      </aside>

      {/* Right: form */}
      <main className="flex flex-col min-h-screen px-5 sm:px-10 py-8">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex lg:invisible items-center gap-2.5" aria-label="PRAMAAN home">
            <span className="w-8 h-8 rounded-lg bg-lime text-ink flex items-center justify-center">
              <ArrowIcon />
            </span>
            <span className="font-display font-extrabold tracking-tight text-lg text-ink">PRAMAAN</span>
          </Link>
          <Link to="/" className="text-xs font-semibold text-muted-strong hover:text-ink transition-colors">
            ← Back to home
          </Link>
        </div>

        <div className="flex-1 flex items-center justify-center py-10">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="w-full max-w-md"
          >
            <div className="bg-white rounded-[28px] border border-line p-6 sm:p-9">
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink mb-2">{title}</h1>
              <p className="text-sm text-muted-strong mb-7">{subtitle}</p>
              {children}
            </div>
            <div className="text-center text-sm text-muted-strong mt-6">{footer}</div>
          </motion.div>
        </div>
      </main>
    </div>
  );
}

/** Labelled text input in the new design. Keeps the given id so labels and tests work. */
export function Field({
  id,
  label,
  hint,
  type = "text",
  ...rest
}: { id: string; label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <div className="mb-4">
      <label htmlFor={id} className="block text-xs font-semibold text-ink mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && show ? "text" : type}
          className={`w-full px-4 py-3 rounded-xl bg-white border border-line text-sm text-ink transition-colors focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10 ${isPassword ? "pr-16" : ""}`}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-strong hover:text-ink"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? "Hide" : "Show"}
          </button>
        )}
      </div>
      {hint && <p className="text-[11px] text-muted mt-1.5">{hint}</p>}
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="mb-5 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm text-ink flex gap-2">
      <span className="text-bad font-bold" aria-hidden="true">!</span>
      <span>{message}</span>
    </div>
  );
}

export function PrimaryButton({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
  return (
    <motion.button
      type="submit"
      disabled={disabled}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      className="w-full mt-2 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-lime text-ink hover:bg-lime-strong font-bold text-sm border border-ink/10 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
    >
      {children}
    </motion.button>
  );
}
