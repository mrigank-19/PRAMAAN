import { createContext, ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { logout } from "../../lib/auth";
import { clearShellInfo, fetchShellInfo, SHELL_REFRESH_EVENT, ShellInfo } from "../../lib/session";
import CopilotWidget from "../../copilot/CopilotWidget";
import { ArrowIcon, EASE } from "../landing/shared";

export const STEPS = [
  { n: 1, to: "/passport", label: "Passport", match: ["/passport", "/credit-profile"] },
  { n: 2, to: "/dashboard", label: "Marketplace", match: ["/dashboard"] },
  { n: 3, to: "/financial-health", label: "Financial Health", match: ["/financial-health"] },
  { n: 4, to: "/connect-data", label: "Data Sources", match: ["/connect-data", "/verification"] },
  { n: 5, to: "/sharing", label: "Access & Consent", match: ["/sharing"] },
];

function initials(name: string | null) {
  if (!name) return "··";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

function UserMenu({ info }: { info: ShellInfo | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  function handleLogout() {
    clearShellInfo();
    logout();
    navigate("/");
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl hover:bg-white/5 transition-colors"
        data-testid="user-menu-button"
      >
        <span className="w-8 h-8 rounded-full bg-white/10 text-white font-mono text-[11px] font-semibold flex items-center justify-center">
          {initials(info?.businessName ?? null)}
        </span>
        <span className="hidden md:inline text-sm font-medium text-white max-w-[160px] truncate">{info?.businessName ?? "Your business"}</span>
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
            className="absolute right-0 mt-2 w-52 bg-white rounded-2xl border border-line p-1.5 shadow-xl z-50"
            data-testid="user-menu"
          >
            <Link role="menuitem" to="/business-profile" onClick={() => setOpen(false)} className="block px-3 py-2.5 rounded-xl text-sm text-ink hover:bg-section">
              Business Profile
            </Link>
            <Link role="menuitem" to="/settings" onClick={() => setOpen(false)} className="block px-3 py-2.5 rounded-xl text-sm text-ink hover:bg-section">
              Settings
            </Link>
            <div className="h-px bg-line my-1" />
            <button role="menuitem" type="button" onClick={handleLogout} className="w-full text-left px-3 py-2.5 rounded-xl text-sm text-ink hover:bg-section">
              Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function BandChip({ info }: { info: ShellInfo | null }) {
  if (!info) return null;
  const text = info.excluded ? "Score on hold" : info.band ? `${info.band} passport` : "Verification in progress";
  const cls = info.band && !info.excluded ? "bg-lime text-ink" : "bg-white/10 text-white/80";
  return (
    <span className={`hidden sm:inline-flex px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${cls}`} data-testid="band-chip">
      {text}
    </span>
  );
}

/** Step chips [01] [02] ... shown at the top of every main page; each one opens that page. */
export function StepChips({ active }: { active: number }) {
  return (
    <nav className="flex gap-2 mb-5" aria-label="Sections">
      {STEPS.map((s) => (
        <Link
          key={s.n}
          to={s.to}
          aria-label={s.label}
          aria-current={s.n === active ? "page" : undefined}
          className={`font-mono text-xs px-2.5 py-1 rounded-lg border transition-colors ${
            s.n === active ? "bg-lime border-lime text-ink font-semibold" : "border-line text-muted hover:text-ink hover:border-ink/30"
          }`}
        >
          [0{s.n}]
        </Link>
      ))}
    </nav>
  );
}

const FrameContext = createContext(false);

/**
 * The persistent frame (top bar, footer, copilot). It stays mounted while you move between tabs,
 * so only the page content changes: no flash in the top bar, and the active pill glides to the new tab.
 */
export function ShellFrame({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [info, setInfo] = useState<ShellInfo | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let live = true;
    const load = () =>
      fetchShellInfo()
        .then((i) => live && setInfo(i))
        .catch(() => {});
    load();
    window.addEventListener(SHELL_REFRESH_EVENT, load);
    return () => {
      live = false;
      window.removeEventListener(SHELL_REFRESH_EVENT, load);
    };
  }, [location.pathname]);

  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = "#161616";
    return () => {
      document.body.style.background = prev;
    };
  }, []);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const isActive = (match: string[]) => match.some((m) => location.pathname === m || location.pathname.startsWith(m + "/"));

  return (
    <div className="min-h-screen bg-canvas text-white flex flex-col" data-testid="app-shell">
      <header className="pm-root bg-canvas text-white px-4 sm:px-8 pt-5 pb-4 relative z-40">
        <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-4">
          <Link to="/passport" className="flex items-center gap-2.5 shrink-0" aria-label="PRAMAAN home">
            <span className="w-9 h-9 rounded-xl bg-lime text-ink flex items-center justify-center">
              <ArrowIcon />
            </span>
            <span className="font-display font-extrabold tracking-tight text-lg text-white">PRAMAAN</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-ink-dark border border-line-dark" aria-label="Main" data-testid="main-nav">
            {STEPS.map((s) => {
              const active = isActive(s.match);
              return (
                <NavLink
                  key={s.to}
                  to={s.to}
                  className={`relative px-4 py-1.5 rounded-xl text-[13px] font-medium transition-colors duration-200 ${
                    active ? "text-ink font-semibold" : "text-white/70 hover:text-white hover:bg-white/5"
                  }`}
                  data-active={active ? "true" : undefined}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-xl bg-lime"
                      transition={{ type: "spring", stiffness: 520, damping: 40, mass: 0.8 }}
                    />
                  )}
                  <span className="relative">{s.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <BandChip info={info} />
            <UserMenu info={info} />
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
            <motion.nav
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden max-w-[1320px] mx-auto overflow-hidden"
              aria-label="Main (mobile)"
            >
              <div className="mt-3 p-1.5 rounded-2xl bg-ink-dark border border-line-dark grid gap-1">
                {STEPS.map((s) => (
                  <Link
                    key={s.to}
                    to={s.to}
                    className={`px-4 py-2.5 rounded-xl text-sm ${isActive(s.match) ? "bg-lime text-ink font-semibold" : "text-white/80"}`}
                  >
                    <span className="font-mono text-xs mr-2 opacity-60">0{s.n}</span>
                    {s.label}
                  </Link>
                ))}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1 px-3 sm:px-8 pb-6">{children}</main>

      <footer className="pm-root bg-canvas px-4 pb-6 text-center text-[11px] text-white/40">
        PRAMAAN SME PORTAL · All names, banks and figures are illustrative synthetic data for demonstration.
      </footer>
      <CopilotWidget />
    </div>
  );
}

/** Route layout for every signed-in owner page: one persistent frame, page content fades in on each switch. */
export function FrameLayout() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);
  return (
    <FrameContext.Provider value={true}>
      <ShellFrame>
        <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: EASE }}>
          <Outlet />
        </motion.div>
      </ShellFrame>
    </FrameContext.Provider>
  );
}

/**
 * A signed-in owner page's content block (new PRAMAAN design): section card with title and step chips.
 * `legacy` pages (not redesigned yet) render on the dark canvas in their old style.
 * Inside FrameLayout only the content renders; used on its own it brings its own frame.
 */
export default function Shell({
  step,
  title,
  subtitle,
  actions,
  children,
  legacy = false,
}: {
  step?: number;
  title?: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  legacy?: boolean;
}) {
  const inFrame = useContext(FrameContext);
  const content = legacy ? (
    <div className="max-w-[1320px] mx-auto" data-testid="legacy-content">
      <div className="cb-container cb-section-tight">{children}</div>
    </div>
  ) : (
    <div className="pm-root max-w-[1320px] mx-auto bg-section text-ink rounded-[28px] p-5 sm:p-10">
      {step && <StepChips active={step} />}
      {title && (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <h1 className="font-display text-3xl sm:text-[40px] font-extrabold tracking-tight leading-tight">{title}</h1>
          {(subtitle || actions) && (
            <div className="md:text-right">
              {subtitle && <p className="text-sm text-muted-strong max-w-md md:ml-auto">{subtitle}</p>}
              {actions}
            </div>
          )}
        </div>
      )}
      {children}
    </div>
  );
  return inFrame ? content : <ShellFrame>{content}</ShellFrame>;
}
