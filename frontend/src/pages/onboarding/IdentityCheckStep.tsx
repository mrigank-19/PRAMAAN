import { FormEvent, useState } from "react";
import { runIdentityCheck } from "../../lib/business";
import { errorMessage } from "../../lib/useAsync";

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
      <h2>Identity check</h2>
      <p className="cb-subtitle">
        Simulated DigiLocker check (demo build — no real government API call is made).
      </p>
      {error && <div className="cb-error">{error}</div>}
      <div className="cb-field">
        <label htmlFor="ownerPan">Owner PAN</label>
        <input
          id="ownerPan"
          value={ownerPan}
          onChange={(e) => setOwnerPan(e.target.value)}
          placeholder="ABCDE1234F"
        />
      </div>
      <div className="cb-field">
        <label htmlFor="aadhaar">Aadhaar number</label>
        <input
          id="aadhaar"
          value={aadhaar}
          onChange={(e) => setAadhaar(e.target.value)}
          placeholder="12-digit number"
          inputMode="numeric"
        />
      </div>
      <button className="cb-btn cb-btn-primary" type="submit" style={{ width: "100%" }} disabled={checking}>
        {checking ? "Verifying..." : "Verify identity"}
      </button>
    </form>
  );
}
