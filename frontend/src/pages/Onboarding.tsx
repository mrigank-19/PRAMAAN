import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import BusinessDetailsStep from "./onboarding/BusinessDetailsStep";
import IdentityCheckStep from "./onboarding/IdentityCheckStep";
import ConnectSourceStep from "./onboarding/ConnectSourceStep";
import ConsentStep from "./onboarding/ConsentStep";
import { ErrorNote } from "./onboarding/OnboardingUI";
import { ArrowIcon, EASE } from "./landing/shared";
import { fetchBusiness, setOnboardingStep } from "../lib/business";
import { errorMessage, useAsync } from "../lib/useAsync";

const STEP_COUNT = 4;
const STEP_NAMES = ["Business", "Identity", "Data", "Consent"];

export default function Onboarding() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const business = useAsync(fetchBusiness, []);
  const [step, setStep] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = "#161616";
    return () => {
      document.body.style.background = prev;
    };
  }, []);

  // Resumable: the server remembers how far this account got.
  const current = business.data ? step ?? Math.min(business.data.onboardingStep, STEP_COUNT - 1) : 0;

  async function goToStep(next: number) {
    setError("");
    try {
      await setOnboardingStep(next);
      setStep(next);
      window.scrollTo(0, 0);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function handleStepComplete() {
    if (current === STEP_COUNT - 1) {
      await setOnboardingStep(STEP_COUNT);
      navigate("/dashboard");
    } else {
      await goToStep(current + 1);
    }
  }

  return (
    <div className="pm-root min-h-screen bg-canvas text-white px-5 sm:px-10 py-8" data-testid="onboarding-page">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <Link to="/" className="flex items-center gap-2.5" aria-label="PRAMAAN home">
            <span className="w-8 h-8 rounded-lg bg-lime text-ink flex items-center justify-center">
              <ArrowIcon />
            </span>
            <span className="font-display font-extrabold tracking-tight text-lg">PRAMAAN</span>
          </Link>
          <span className="font-mono text-[11px] uppercase tracking-widest text-white/50">Step {current + 1} of {STEP_COUNT}</span>
        </div>

        {/* Step chips */}
        <ol className="flex gap-2 mb-6" aria-label="Setup progress">
          {STEP_NAMES.map((name, i) => (
            <li
              key={name}
              data-active={i === current}
              data-done={i < current}
              className={`flex-1 rounded-xl border px-3 py-2 transition-colors ${
                i === current ? "bg-lime text-ink border-lime" : i < current ? "border-white/30 text-white" : "border-line-dark text-white/40"
              }`}
            >
              <span className="font-mono text-[10px] block">{i < current ? "✓" : `0${i + 1}`}</span>
              <span className="text-xs font-semibold">{name}</span>
            </li>
          ))}
        </ol>

        <motion.div
          key={current}
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="bg-section text-ink rounded-[28px] p-6 sm:p-9"
        >
          {business.loading && <p className="text-sm text-muted-strong">Loading…</p>}
          {business.error && <ErrorNote message={business.error} />}
          {business.data && (
            <>
              <ErrorNote message={error} />
              {current === 0 && <BusinessDetailsStep initial={business.data.details} onNext={handleStepComplete} />}
              {current === 1 && <IdentityCheckStep onNext={handleStepComplete} />}
              {current === 2 && <ConnectSourceStep onNext={handleStepComplete} />}
              {current === 3 && <ConsentStep onNext={handleStepComplete} />}
            </>
          )}
        </motion.div>
        <p className="text-xs text-white/40 text-center mt-6">All names and figures in this demo are synthetic.</p>
      </div>
    </div>
  );
}
