import { FormEvent, useState } from "react";
import { BusinessDetails, saveBusinessDetails } from "../../lib/business";
import { INDUSTRIES } from "../../lib/industries";
import { clearPrefillGstin, readPrefillGstin, readPrefillName, savePrefillName } from "../../lib/prefill";
import { errorMessage } from "../../lib/useAsync";
import { ErrorNote, Label, LimeButton, StepHead, inputCls } from "./OnboardingUI";

export default function BusinessDetailsStep({
  initial,
  onNext,
}: {
  initial: BusinessDetails | null;
  onNext: () => void;
}) {
  const [businessName, setBusinessName] = useState(() => initial?.businessName || readPrefillName());
  const [industry, setIndustry] = useState<string>(initial?.industry ?? INDUSTRIES[0]);
  const [gstin, setGstin] = useState(initial?.gstin || readPrefillGstin());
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
      clearPrefillGstin();
      savePrefillName("");
      onNext();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <StepHead label="Step 01 · Business" title="Business details" text="Tell us about your business." />
      <ErrorNote message={error} />
      <div className="mb-4">
        <Label htmlFor="businessName">Business name</Label>
        <input id="businessName" className={inputCls} value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
      </div>
      <div className="mb-4">
        <Label htmlFor="industry">Industry</Label>
        <select id="industry" className={inputCls} value={industry} onChange={(e) => setIndustry(e.target.value)}>
          {INDUSTRIES.map((ind) => (
            <option key={ind} value={ind}>
              {ind.charAt(0).toUpperCase() + ind.slice(1)}
            </option>
          ))}
        </select>
      </div>
      <div className="mb-4">
        <Label htmlFor="gstin">GSTIN</Label>
        <input id="gstin" className={`${inputCls} font-mono`} value={gstin} onChange={(e) => setGstin(e.target.value)} />
      </div>
      <div className="mb-4">
        <Label htmlFor="address">Business address</Label>
        <input id="address" className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <div className="mb-4">
        <Label htmlFor="years">Years in operation</Label>
        <input id="years" className={inputCls} type="number" min={0} value={yearsInOperation} onChange={(e) => setYearsInOperation(e.target.value)} />
      </div>
      <LimeButton type="submit" disabled={saving}>
        {saving ? "Saving..." : "Continue"}
      </LimeButton>
    </form>
  );
}
