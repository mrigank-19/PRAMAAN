import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE, useToast } from "./shared";

type State = "clean" | "loop" | "invoice";

const STATES: Record<State, { passport: string; passportTone: string; status: string; statusTone: string; toast: string }> = {
  clean: {
    passport: "Scored • Excellent",
    passportTone: "text-lime",
    status: "Clean • no issues found",
    statusTone: "text-ok",
    toast: "Sandbox reset to the verified demo business.",
  },
  loop: {
    passport: "Score on hold",
    passportTone: "text-bad",
    status: "Circular payment loop found • sent for manual review",
    statusTone: "text-bad",
    toast: "Circular payment loop detected. The score is on hold until a reviewer checks it.",
  },
  invoice: {
    passport: "Scored • invoice excluded",
    passportTone: "text-warn",
    status: "Invoice not verified • no e-Way bill or GST match",
    statusTone: "text-warn",
    toast: "Fake invoice flagged. It doesn't count towards the passport.",
  },
};

export default function Sandbox({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const [state, setState] = useState<State>("clean");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setState("clean");
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  function inject(next: State) {
    setState(next);
    toast(STATES[next].toast);
  }

  const s = STATES[state];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sandbox-title"
            data-testid="sandbox"
            className="relative w-full max-w-lg paper-dark bg-canvas text-white rounded-3xl border border-line-dark p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.25, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close sandbox"
              className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-xl leading-none"
            >
              ×
            </button>
            <span className="inline-block px-3 py-1 rounded-lg bg-lime/15 text-lime tabular-nums text-sm font-semibold mb-4">Live demo</span>
            <h3 id="sandbox-title" className="text-3xl font-extrabold mb-2">
              Test the passport checks
            </h3>
            <p className="text-base text-white/80 mb-6">
              Inject fake signals into a demo business and watch the checks respond. Nothing here touches real data.
            </p>

            <div className="grid sm:grid-cols-2 gap-3 mb-6 tabular-nums">
              <div className="p-4 rounded-2xl bg-ink-dark border border-line-dark">
                <span className="text-sm text-white/75 block mb-1">Passport</span>
                <span className={`text-sm font-bold ${s.passportTone}`} data-testid="sandbox-passport">
                  {s.passport}
                </span>
              </div>
              <div className="p-4 rounded-2xl bg-ink-dark border border-line-dark">
                <span className="text-sm text-white/75 block mb-1">Status</span>
                <span className={`text-sm font-bold ${s.statusTone}`} data-testid="sandbox-status">
                  {s.status}
                </span>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <button
                type="button"
                onClick={() => inject("loop")}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-bad/10 border border-bad/30 hover:bg-bad/20 text-left transition-colors"
              >
                <span>1. Inject a circular payment loop</span>
                <span className="tabular-nums text-sm shrink-0 text-bad">Run →</span>
              </button>
              <button
                type="button"
                onClick={() => inject("invoice")}
                className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl bg-warn/10 border border-warn/30 hover:bg-warn/20 text-left transition-colors"
              >
                <span>2. Inject a fake invoice (no e-Way bill or GST)</span>
                <span className="tabular-nums text-sm shrink-0 text-warn">Run →</span>
              </button>
              <button
                type="button"
                onClick={() => inject("clean")}
                className="w-full p-3.5 rounded-xl bg-white/10 hover:bg-white/15 font-semibold transition-colors"
              >
                Reset demo business
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
