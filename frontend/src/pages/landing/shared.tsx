import { ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { isAuthenticated } from "../../lib/auth";

export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Keep the visitor on their current account when starting a passport. */
export function useStartFlow() {
  const navigate = useNavigate();
  const signedIn = isAuthenticated();
  const go = useCallback(() => {
    if (isAuthenticated()) navigate("/dashboard");
    else navigate("/signup");
  }, [navigate]);
  return { go, signedIn };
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

/** Arrow icon used on CTAs and the logo. */
export function ArrowIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
    </svg>
  );
}
