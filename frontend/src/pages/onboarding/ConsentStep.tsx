import { useState } from "react";
import { giveConsent } from "../../lib/business";

export default function ConsentStep({ onNext }: { onNext: () => void }) {
  const [agreed, setAgreed] = useState(false);

  function handleContinue() {
    if (!agreed) return;
    giveConsent();
    onNext();
  }

  return (
    <div>
      <h2>Consent</h2>
      <p className="cb-subtitle">What we collect, and why.</p>
      <ul className="cb-intro-list" style={{ margin: "0 0 16px" }}>
        <li>We read your connected records (bank, GST, invoices, and anything else you connect) to
        verify your business activity.</li>
        <li>We use them to generate your credit score and Digital Business Passport.</li>
        <li>We never share your passport with a lender without your separate, explicit action.</li>
        <li>You can revoke any lender's access at any time from Sharing &amp; Access.</li>
      </ul>
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 20 }}>
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>I understand and agree to let CredBridge access the data sources I connect, for the
        purpose of verification and credit scoring.</span>
      </label>
      <button
        className="cb-btn cb-btn-primary"
        style={{ width: "100%" }}
        disabled={!agreed}
        onClick={handleContinue}
      >
        Agree &amp; continue
      </button>
    </div>
  );
}
