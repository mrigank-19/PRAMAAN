import { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import { BusinessDetails, fetchBusiness, saveBusinessDetails } from "../lib/business";
import { INDUSTRIES } from "../lib/industries";
import { errorMessage, useAsync } from "../lib/useAsync";

export default function BusinessProfile() {
  const business = useAsync(fetchBusiness, []);
  const [details, setDetails] = useState<BusinessDetails | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (business.data) {
      setDetails(
        business.data.details ?? { businessName: "", industry: INDUSTRIES[0], gstin: "", address: "", yearsInOperation: 0 }
      );
    }
  }, [business.data]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!details) return;
    setSaving(true);
    setError("");
    try {
      await saveBusinessDetails(details);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const identity = business.data?.identity;

  return (
    <AppShell>
      <h1>Business Profile</h1>
      <p className="cb-muted">Keep your registered business details up to date.</p>
      {business.loading && <p>Loading...</p>}
      {business.error && <div className="cb-error">{business.error}</div>}

      {details && (
        <form onSubmit={handleSave} className="cb-form" style={{ maxWidth: 480, marginTop: "1.5rem" }}>
          <label>
            Business name
            <input value={details.businessName} onChange={(e) => setDetails({ ...details, businessName: e.target.value })} required />
          </label>
          <label>
            Industry
            <select value={details.industry} onChange={(e) => setDetails({ ...details, industry: e.target.value })}>
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </label>
          <label>
            GSTIN
            <input value={details.gstin} onChange={(e) => setDetails({ ...details, gstin: e.target.value })} required />
          </label>
          <label>
            Registered address
            <input value={details.address} onChange={(e) => setDetails({ ...details, address: e.target.value })} required />
          </label>
          <label>
            Years in operation
            <input
              type="number"
              min={0}
              value={details.yearsInOperation}
              onChange={(e) => setDetails({ ...details, yearsInOperation: Number(e.target.value) })}
              required
            />
          </label>
          {error && <div className="cb-error">{error}</div>}
          <button type="submit" className="cb-btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
          {saved && <p style={{ color: "var(--cb-accent)" }}>Saved.</p>}
        </form>
      )}

      {identity && (
        <div className="cb-card" style={{ maxWidth: 480, marginTop: "2rem" }}>
          <h3 style={{ marginTop: 0 }}>Identity verification</h3>
          <p className="cb-muted" style={{ margin: 0 }}>
            PAN: {identity.ownerPan} · Aadhaar: {identity.ownerAadhaarMasked}
          </p>
          <p style={{ margin: "0.4rem 0 0", color: "var(--cb-accent)" }}>Verified</p>
        </div>
      )}
    </AppShell>
  );
}
