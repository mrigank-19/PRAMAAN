import { FormEvent, useState } from "react";
import { BusinessDetails, saveBusinessDetails } from "../../lib/business";
import { INDUSTRIES } from "../../lib/industries";
import { errorMessage } from "../../lib/useAsync";

export default function BusinessDetailsStep({
  initial,
  onNext,
}: {
  initial: BusinessDetails | null;
  onNext: () => void;
}) {
  const [businessName, setBusinessName] = useState(initial?.businessName ?? "");
  const [industry, setIndustry] = useState<string>(initial?.industry ?? INDUSTRIES[0]);
  const [gstin, setGstin] = useState(initial?.gstin ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [yearsInOperation, setYearsInOperation] = useState(initial ? String(initial.yearsInOperation) : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!businessName || !gstin || !address || yearsInOperation === "") {
      setError("All fields are required.");
      return;
    }
    setSaving(true);
    try {
      await saveBusinessDetails({ businessName, industry, gstin, address, yearsInOperation: Number(yearsInOperation) });
      onNext();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Business details</h2>
      <p className="cb-subtitle">Tell us about your business.</p>
      {error && <div className="cb-error">{error}</div>}
      <div className="cb-field">
        <label htmlFor="businessName">Business name</label>
        <input id="businessName" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
      </div>
      <div className="cb-field">
        <label htmlFor="industry">Industry</label>
        <select
          id="industry"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          style={{
            width: "100%",
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid var(--cb-border)",
            background: "var(--cb-bg)",
            color: "var(--cb-text)",
          }}
        >
          {INDUSTRIES.map((ind) => (
            <option key={ind} value={ind}>
              {ind.charAt(0).toUpperCase() + ind.slice(1)}
            </option>
          ))}
        </select>
      </div>
      <div className="cb-field">
        <label htmlFor="gstin">GSTIN</label>
        <input id="gstin" value={gstin} onChange={(e) => setGstin(e.target.value)} />
      </div>
      <div className="cb-field">
        <label htmlFor="address">Business address</label>
        <input id="address" value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <div className="cb-field">
        <label htmlFor="years">Years in operation</label>
        <input
          id="years"
          type="number"
          min={0}
          value={yearsInOperation}
          onChange={(e) => setYearsInOperation(e.target.value)}
        />
      </div>
      <button className="cb-btn cb-btn-primary" type="submit" style={{ width: "100%" }} disabled={saving}>
        {saving ? "Saving..." : "Continue"}
      </button>
    </form>
  );
}
