import { ReactNode, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { adminLogout } from "../../lib/adminAuth";
import { ArrowIcon, EASE } from "../../pages/landing/shared";

export const ADMIN_TABS = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/analytics", label: "Analytics" },
  { to: "/admin/loans", label: "Loan Applications" },
  { to: "/admin/smes", label: "SME Management" },
  { to: "/admin/verification", label: "Data Verification" },
  { to: "/admin/consent", label: "Consent & Audit" },
  { to: "/admin/system", label: "System" },
];

const isActive = (t: (typeof ADMIN_TABS)[number], path: string) => (t.end ? path === t.to : path === t.to || path.startsWith(t.to + "/"));

function AdminMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl hover:bg-white/5 transition-colors"
        data-testid="admin-menu-button"
      >
        <span className="w-8 h-8 rounded-full bg-white/10 text-white font-mono text-[11px] font-semibold flex items-center justify-center">SA</span>
        <span className="hidden xl:inline text-sm font-medium text-white">System Admin</span>
        <svg className="w-3 h-3 text-white/60" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15, ease: EASE }}
            className="absolute right-0 mt-2 w-44 bg-white rounded-2xl border border-line p-1.5 shadow-xl z-50 text-ink"
            data-testid="admin-menu"
          >
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                adminLogout();
                navigate("/admin/login");
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm hover:bg-section"
            >
              Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Admin frame: stays mounted while you move between admin tabs (same idea as the SME frame). */
export default function AdminLayout() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = "#161616";
    return () => {
      document.body.style.background = prev;
    };
  }, []);
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-canvas text-white flex flex-col" data-testid="admin-shell">
      <header className="pm-root bg-canvas text-white px-4 sm:px-8 pt-5 pb-4 relative z-40">
        <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-4">
          <Link to="/admin" className="flex items-center gap-2.5 shrink-0" aria-label="PRAMAAN admin home">
            <span className="w-9 h-9 rounded-xl bg-lime text-ink flex items-center justify-center">
              <ArrowIcon />
            </span>
            <span className="font-display font-extrabold tracking-tight text-lg text-white">PRAMAAN</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-0.5 p-1 rounded-2xl bg-ink-dark border border-line-dark" aria-label="Admin" data-testid="admin-nav">
            {ADMIN_TABS.map((t) => {
              const active = isActive(t, location.pathname);
              return (
                <NavLink
                  key={t.to}
                  to={t.to}
                  end={t.end}
                  data-active={active ? "true" : undefined}
                  className={`relative px-3 py-1.5 rounded-xl text-[13px] whitespace-nowrap transition-colors duration-200 ${
                    active ? "text-ink font-semibold" : "text-white/70 font-medium hover:text-white hover:bg-white/5"
                  }`}
                >
                  {active && (
                    <motion.span layoutId="admin-pill" className="absolute inset-0 rounded-xl bg-lime" transition={{ type: "spring", stiffness: 520, damping: 40, mass: 0.8 }} />
                  )}
                  <span className="relative">{t.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-lime text-ink text-[11px] font-semibold whitespace-nowrap">Admin Portal</span>
            <AdminMenu />
            <button
              type="button"
              className="lg:hidden w-9 h-9 rounded-xl border border-line-dark flex items-center justify-center"
              aria-label={menuOpen ? "Close sections" : "Open sections"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                {menuOpen ? <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" /> : <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
        <AnimatePresence>
          {menuOpen && (
            <motion.nav initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="lg:hidden max-w-[1320px] mx-auto overflow-hidden" aria-label="Admin (mobile)">
              <div className="mt-3 p-1.5 rounded-2xl bg-ink-dark border border-line-dark grid gap-1">
                {ADMIN_TABS.map((t, i) => (
                  <Link key={t.to} to={t.to} className={`px-4 py-2.5 rounded-xl text-sm ${isActive(t, location.pathname) ? "bg-lime text-ink font-semibold" : "text-white/80"}`}>
                    <span className="font-mono text-xs mr-2 opacity-60">0{i + 1}</span>
                    {t.label}
                  </Link>
                ))}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1 px-3 sm:px-8 pb-6">
        <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: EASE }}>
          <Outlet />
        </motion.div>
      </main>

      <footer className="pm-root bg-canvas px-4 pb-6 text-center text-[11px] text-white/40">
        PRAMAAN ADMIN PORTAL · Network Node Auditor view · All names, figures and hashes are illustrative synthetic data for demonstration.
      </footer>
    </div>
  );
}

/** Cream section card with step chips and a title, used by every admin page. */
export function AdminPage({ title, subtitle, actions, children }: { title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  const { pathname } = useLocation();
  const active = ADMIN_TABS.findIndex((t) => isActive(t, pathname));
  return (
    <div className="pm-root max-w-[1320px] mx-auto bg-section text-ink rounded-[28px] p-5 sm:p-10">
      <nav className="flex gap-2 mb-5 flex-wrap" aria-label="Sections">
        {ADMIN_TABS.map((t, i) => (
          <Link
            key={t.to}
            to={t.to}
            aria-label={`${t.label} (step ${i + 1})`}
            aria-current={i === active ? "page" : undefined}
            className={`font-mono text-xs px-2.5 py-1 rounded-lg border transition-colors ${
              i === active ? "bg-lime border-lime text-ink font-semibold" : "border-line text-muted hover:text-ink hover:border-ink/30"
            }`}
          >
            [0{i + 1}]
          </Link>
        ))}
      </nav>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <h1 className="font-display text-3xl sm:text-[40px] font-extrabold tracking-tight leading-tight">{title}</h1>
        {(subtitle || actions) && (
          <div className="md:text-right">
            {subtitle && <p className="text-sm text-muted-strong max-w-md md:ml-auto">{subtitle}</p>}
            {actions}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
