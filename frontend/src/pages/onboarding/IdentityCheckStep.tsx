import { FormEvent, useState } from "react";
import { runIdentityCheck } from "../../lib/business";
import { errorMessage } from "../../lib/useAsync";
import { ErrorNote, Label, LimeButton, StepHead, inputCls } from "./OnboardingUI";

export default function IdentityCheckStep({ onNext }: { onNext: () => void }) {
  const [ownerPan, setOwnerPan] = useState("");
  const [aadhaar, setAadhaar] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(ownerPan)) {
      setError("Enter a valid-looking PAN (e.g. ABCDE1234F).");
      return;
    }
    if (aadhaar.replace(/\D/g, "").length !== 12) {
      setError("Aadhaar number should be 12 digits.");
      return;
    }
    setChecking(true);
    // Simulated DigiLocker round-trip: the backend validates the PAN/Aadhaar
    // shape and keeps only the last 4 Aadhaar digits. A real integration goes
    // through DigiLocker's requester APIs (API Setu).
    try {
      await runIdentityCheck(ownerPan, aadhaar);
      onNext();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setChecking(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <StepHead label="Step 02 · Identity" title="Identity check" text="Simulated DigiLocker check (demo build: no real government API call is made). We keep only the last 4 digits of your Aadhaar." />
      <ErrorNote message={error} />
      <div className="mb-4">
        <Label htmlFor="ownerPan">Owner PAN</Label>
        <input id="ownerPan" className={`${inputCls} font-mono uppercase`} value={ownerPan} onChange={(e) => setOwnerPan(e.target.value)} placeholder="ABCDE1234F" />
      </div>
      <div className="mb-4">
        <Label htmlFor="aadhaar">Aadhaar number</Label>
        <input id="aadhaar" className={`${inputCls} font-mono`} value={aadhaar} onChange={(e) => setAadhaar(e.target.value)} placeholder="12-digit number" inputMode="numeric" />
      </div>
      <LimeButton type="submit" disabled={checking}>
        {checking ? "Verifying..." : "Verify identity"}
      </LimeButton>
    </form>
  );
}
