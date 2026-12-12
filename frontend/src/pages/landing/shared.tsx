import { ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { isAuthenticated } from "../../lib/auth";

export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Where "Enter Workspace" / "Mint Passport" should take this visitor. */
export function useStartFlow() {
  const navigate = useNavigate();
  const signedIn = isAuthenticated();
  const go = useCallback(() => {
    if (isAuthenticated()) navigate("/dashboard");
    else navigate("/signup");
  }, [navigate]);
  return { go, label: signedIn ? "Open Dashboard" : "Enter Workspace", signedIn };
}

/** Fades content up the first time it scrolls into view. */
export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Counts from 0 to `target` once the element is visible. */
export function CountUp({ target }: { target: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduce = useReducedMotion();
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (reduce || target === 0) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / 1400, 1);
      setValue(Math.round((1 - Math.pow(1 - t, 3)) * target));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduce, target]);

  return <span ref={ref}>{value.toLocaleString("en-IN")}</span>;
}

/* ---------- Toast ---------- */

const ToastContext = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [key, setKey] = useState(0);
  const timer = useRef<number>();

  const show = useCallback((msg: string) => {
    setMessage(msg);
    setKey((k) => k + 1);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 4200);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="fixed bottom-6 inset-x-0 z-[70] flex justify-center px-4 pointer-events-none">
        <AnimatePresence>
          {message && (
            <motion.div
              key={key}
              role="status"
              data-testid="landing-toast"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-ink text-white text-sm shadow-xl max-w-md"
            >
              <span className="w-2 h-2 rounded-full bg-lime shrink-0" />
              <span>{message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

/** Small mono label used above cards. */
export function MonoLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`font-mono text-xs uppercase tracking-widest ${className}`}>{children}</p>;
}

/** Arrow icon used on CTAs and the logo. */
export function ArrowIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
    </svg>
  );
}
