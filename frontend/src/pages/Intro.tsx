import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ProgressDots from "../components/ProgressDots";
import { markIntroCompleted } from "../lib/auth";

const STEPS = [
  {
    heading: "Running a business is hard enough. Getting credit shouldn't be harder.",
    body: [
      "Your business generates revenue.",
      "You have customers and regular transactions.",
      "You maintain invoices and payment records.",
      "Yet getting a loan can be difficult without audited financial statements or an established credit history.",
    ],
    closing: "Your business activity deserves to be recognised.",
  },
  {
    heading: "Your business might have more financial evidence than you think.",
    body: [
      "Bank transactions.",
      "GST filings.",
      "Sales and purchase invoices.",
      "Shipping records.",
      "Utility bills.",
      "Marketplace transactions.",
    ],
    closing: "CredBridge brings these records together.",
  },
  {
    heading: "How CredBridge works",
    body: [
      "Connect: bring your business records together.",
      "Verify: cross-check invoices, payments, shipments and other records.",
      "Build: generate a verified credit profile and Digital Business Passport.",
    ],
    closing: "Our main differentiator: cross-source verification.",
  },
  {
    heading: "One verified business identity. Multiple lending opportunities.",
    body: [
      "Understand your business credit profile.",
      "See your score and how lenders view it.",
      "Generate your Digital Business Passport.",
      "Share it with lenders when you choose.",
      "Control what information you disclose and for how long.",
    ],
    closing: "Let's build your business's financial identity.",
  },
];

export default function Intro() {
  const [step, setStep] = useState(0);
  const navigate = useNavigate();
  const isLast = step === STEPS.length - 1;
  const current = STEPS[step];

  function finish() {
    markIntroCompleted();
    navigate("/signup");
  }

  function handleNext() {
    if (isLast) {
      finish();
    } else {
      setStep((s) => s + 1);
    }
  }

  function handleBack() {
    setStep((s) => Math.max(0, s - 1));
  }

  return (
    <div className="cb-intro-screen" style={{ position: "relative" }}>
      <button className="cb-btn cb-intro-skip" onClick={finish}>
        Skip
      </button>
      <div className="cb-intro-content">
        <ProgressDots total={STEPS.length} current={step} />
        <h1>{current.heading}</h1>
        <ul className="cb-intro-list">
          {current.body.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
        <p>
          <strong>{current.closing}</strong>
        </p>
        <div className="cb-intro-nav">
          {step > 0 && (
            <button className="cb-btn" onClick={handleBack}>
              Back
            </button>
          )}
          <button className="cb-btn cb-btn-primary" onClick={handleNext}>
            {isLast ? "Create Your Account" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
