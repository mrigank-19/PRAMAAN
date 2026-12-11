import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ProgressDots from "../components/ProgressDots";
import BusinessDetailsStep from "./onboarding/BusinessDetailsStep";
import IdentityCheckStep from "./onboarding/IdentityCheckStep";
import ConnectSourceStep from "./onboarding/ConnectSourceStep";
import ConsentStep from "./onboarding/ConsentStep";
import { fetchBusiness, setOnboardingStep } from "../lib/business";
import { errorMessage, useAsync } from "../lib/useAsync";

const STEP_COUNT = 4;

export default function Onboarding() {
  const navigate = useNavigate();
  const business = useAsync(fetchBusiness, []);
  const [step, setStep] = useState<number | null>(null);
  const [error, setError] = useState("");

  if (business.loading) return <div className="cb-auth-page"><p>Loading...</p></div>;
  if (business.error || !business.data) {
    return <div className="cb-auth-page"><div className="cb-error">{business.error}</div></div>;
  }

  // Resumable: the server remembers how far this account got.
  const current = step ?? Math.min(business.data.onboardingStep, STEP_COUNT - 1);

  async function goToStep(next: number) {
    setError("");
    try {
      await setOnboardingStep(next);
      setStep(next);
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
    <div className="cb-auth-page">
      <div className="cb-auth-card cb-card" style={{ maxWidth: 460 }}>
        <ProgressDots total={STEP_COUNT} current={current} />
        {error && <div className="cb-error">{error}</div>}
        {current === 0 && <BusinessDetailsStep initial={business.data.details} onNext={handleStepComplete} />}
        {current === 1 && <IdentityCheckStep onNext={handleStepComplete} />}
        {current === 2 && <ConnectSourceStep onNext={handleStepComplete} />}
        {current === 3 && <ConsentStep onNext={handleStepComplete} />}
      </div>
    </div>
  );
}
