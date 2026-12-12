import { useState } from "react";
import { giveConsent } from "../../lib/business";
import { errorMessage } from "../../lib/useAsync";
import { ErrorNote, LimeButton, StepHead } from "./OnboardingUI";

export default function ConsentStep({ onNext }: { onNext: () => void }) {
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleContinue() {
    if (!agreed) return;
    setSaving(true);
    setError("");
    try {
      await giveConsent();
      onNext();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const points = [
    "We read your connected records (bank, GST, invoices, and anything else you connect) to verify your business activity.",
    "We use them to generate your score and your Digital Business Passport.",
    "We never share your passport with a lender without your separate, explicit action.",
    "You can revoke any lender's access at any time from Access & Consent.",
  ];

  return (
    <div>
      <StepHead label="Step 04 · Consent" title="Consent" text="What we collect, and why." />
      <ul className="space-y-3 mb-6">
        {points.map((t, i) => (
          <li key={t} className="flex gap-3 text-sm text-ink leading-relaxed">
            <span className="font-mono text-[11px] text-muted pt-0.5">0{i + 1}</span>
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <label className="flex gap-3 items-start p-4 rounded-xl bg-white border border-line mb-5 cursor-pointer">
        <input type="checkbox" className="mt-0.5 w-4 h-4 accent-ink" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span className="text-sm text-ink">
          I understand and agree to let PRAMAAN access the data sources I connect, for the purpose of verification and scoring.
        </span>
      </label>
      <ErrorNote message={error} />
      <LimeButton disabled={!agreed || saving} onClick={handleContinue}>
        Agree &amp; continue
      </LimeButton>
    </div>
  );
}
