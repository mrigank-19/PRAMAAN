import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ProgressDots from "../components/ProgressDots";
import BusinessDetailsStep from "./onboarding/BusinessDetailsStep";
import IdentityCheckStep from "./onboarding/IdentityCheckStep";
import ConnectSourceStep from "./onboarding/ConnectSourceStep";
import ConsentStep from "./onboarding/ConsentStep";
import { getOnboardingStep, setOnboardingStep } from "../lib/business";

const STEP_COUNT = 4;

export default function Onboarding() {
  const navigate = useNavigate();
  // Resumable: if the SME left partway through, they pick up where they left off.
  const [step, setStep] = useState(() => Math.min(getOnboardingStep(), STEP_COUNT - 1));

  function goToStep(next: number) {
    setStep(next);
    setOnboardingStep(next);
  }

  function handleStepComplete() {
    if (step === STEP_COUNT - 1) {
      setOnboardingStep(STEP_COUNT); // fully done
      navigate("/dashboard");
    } else {
      goToStep(step + 1);
    }
  }

  return (
    <div className="cb-auth-page">
      <div className="cb-auth-card cb-card" style={{ maxWidth: 460 }}>
        <ProgressDots total={STEP_COUNT} current={step} />
        {step === 0 && <BusinessDetailsStep onNext={handleStepComplete} />}
        {step === 1 && <IdentityCheckStep onNext={handleStepComplete} />}
        {step === 2 && <ConnectSourceStep onNext={handleStepComplete} />}
        {step === 3 && <ConsentStep onNext={handleStepComplete} />}
      </div>
    </div>
  );
}
