import { useState } from "react";
import AppShell from "../components/AppShell";
import { getBusinessProfile, saveBusinessDetails, BusinessDetails } from "../lib/business";
import { INDUSTRIES } from "../lib/industries";

export default function BusinessProfile() {
  const profile = getBusinessProfile();
  const [details, setDetails] = useState<BusinessDetails>(
    profile.details ?? {
      businessName: "",
      industry: INDUSTRIES[0],
      gstin: "",
      address: "",
      yearsInOperation: "",
    }
  );
  const [saved, setSaved] = useState(false);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    saveBusinessDetails(details);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <AppShell>
      <h1>Business Profile</h1>
      <p className="cb-muted">Keep your registered business details up to date.</p>

      <form onSubmit={handleSave} className="cb-form" style={{ maxWidth: 480, marginTop: "1.5rem" }}>
        <label>
          Business name
          <input
            value={details.businessName}
            onChange={(e) => setDetails({ ...details, businessName: e.target.value })}
            required
          />
        </label>
        <label>
          Industry
          <select
            value={details.industry}
            onChange={(e) => setDetails({ ...details, industry: e.target.value })}
          >
            {INDUSTRIES.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
        <label>
          GSTIN
          <input
            value={details.gstin}
            onChange={(e) => setDetails({ ...details, gstin: e.target.value })}
            required
          />
        </label>
        <label>
          Registered address
          <input
            value={details.address}
            onChange={(e) => setDetails({ ...details, address: e.target.value })}
            required
          />
        </label>
        <label>
          Years in operation
          <input
            value={details.yearsInOperation}
            onChange={(e) => setDetails({ ...details, yearsInOperation: e.target.value })}
            required
          />
        </label>

        <button type="submit" className="cb-btn-primary">
          Save changes
        </button>
        {saved && <p style={{ color: "var(--cb-accent)" }}>Saved.</p>}
      </form>

      {profile.identity && (
        <div className="cb-card" style={{ maxWidth: 480, marginTop: "2rem" }}>
          <h3 style={{ marginTop: 0 }}>Identity verification</h3>
          <p className="cb-muted" style={{ margin: 0 }}>
            PAN: {profile.identity.ownerPan} · Aadhaar: {profile.identity.ownerAadhaarMasked}
          </p>
          <p style={{ margin: "0.4rem 0 0", color: profile.identity.verified ? "var(--cb-accent)" : "inherit" }}>
            {profile.identity.verified ? "Verified" : "Not verified"}
          </p>
        </div>
      )}
    </AppShell>
  );
}
