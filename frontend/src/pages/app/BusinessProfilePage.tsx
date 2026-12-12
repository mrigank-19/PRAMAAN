import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Shell from "./Shell";
import { Field, FormError } from "../auth/AuthLayout";
import { BusinessDetails, BusinessProfile, fetchBusiness, saveBusinessDetails } from "../../lib/business";
import { INDUSTRIES } from "../../lib/industries";
import { isValidGstin } from "../../lib/prefill";
import { refreshShellInfo } from "../../lib/session";
import { parseTs } from "../../lib/format";
import { errorMessage } from "../../lib/useAsync";
import { sectorLabel } from "../../components/passport/passportFormat";

const maskPan = (pan: string) => (pan.length >= 4 ? "XXXXXX" + pan.slice(-4) : pan);

function Fact({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="flex justify-between gap-4 py-2.5 text-sm">
      <span className="text-muted-strong">{label}</span>
      <span className="font-semibold text-right" data-testid={testId}>
        {value}
      </span>
    </div>
  );
}

export default function BusinessProfilePage() {
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [details, setDetails] = useState<BusinessDetails | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchBusiness()
      .then((p) => {
        setProfile(p);
        setDetails(p.details ?? { businessName: "", industry: INDUSTRIES[0], gstin: "", address: "", yearsInOperation: 0 });
      })
      .catch((e) => setLoadError(errorMessage(e)));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!details) return;
    const clean = { ...details, businessName: details.businessName.trim(), gstin: details.gstin.trim().toUpperCase(), address: details.address.trim() };
    if (!clean.businessName || !clean.address) {
      setError("Business name and address can't be empty.");
      return;
    }
    if (!isValidGstin(clean.gstin)) {
      setError("That GSTIN doesn't look right. It has 15 characters, like 27ABCDE1234F1Z5.");
      return;
    }
    if (!Number.isInteger(clean.yearsInOperation) || clean.yearsInOperation < 0 || clean.yearsInOperation > 150) {
      setError("Enter years in operation as a whole number.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const p = await saveBusinessDetails(clean);
      setProfile(p);
      setDetails(p.details ?? clean);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      refreshShellInfo();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const identity = profile?.identity;
  const verifiedOn = parseTs(identity?.verifiedAt ?? null);

  return (
    <Shell title="Business Profile." subtitle="Your registered business details. These appear on your Digital Business Passport.">
      <FormError message={loadError} />
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white rounded-3xl border border-line p-5 sm:p-7" aria-labelledby="bp-title">
          <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-1.5">REGISTERED DETAILS</span>
          <h2 id="bp-title" className="font-display text-xl font-bold tracking-tight mb-5">
            Business details.
          </h2>
          {!details && !loadError && <div className="h-72 rounded-2xl bg-section animate-pulse" />}
          {details && (
            <form onSubmit={save} noValidate data-testid="business-form">
              <Field id="businessName" label="Business name" value={details.businessName} onChange={(e) => setDetails({ ...details, businessName: e.target.value })} required />
              <div className="mb-4">
                <label htmlFor="industry" className="block text-xs font-semibold text-ink mb-1.5">
                  Industry
                </label>
                <select
                  id="industry"
                  value={details.industry}
                  onChange={(e) => setDetails({ ...details, industry: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-line text-sm text-ink focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10"
                >
                  {INDUSTRIES.map((i) => (
                    <option key={i} value={i}>
                      {sectorLabel(i)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid sm:grid-cols-2 gap-x-4">
                <Field
                  id="gstin"
                  label="GSTIN"
                  value={details.gstin}
                  onChange={(e) => setDetails({ ...details, gstin: e.target.value.toUpperCase() })}
                  maxLength={15}
                  hint="15 characters, from your GST registration"
                  required
                />
                <Field
                  id="years"
                  label="Years in operation"
                  type="number"
                  min={0}
                  max={150}
                  value={String(details.yearsInOperation)}
                  onChange={(e) => setDetails({ ...details, yearsInOperation: e.target.value === "" ? 0 : Math.floor(Number(e.target.value)) })}
                  required
                />
              </div>
              <Field id="address" label="Registered address" value={details.address} onChange={(e) => setDetails({ ...details, address: e.target.value })} required />
              <FormError message={error} />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-3 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black disabled:opacity-50"
                  data-testid="business-save"
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
                {saved && (
                  <span role="status" className="text-sm font-semibold text-ok" data-testid="business-saved">
                    ✓ Saved
                  </span>
                )}
              </div>
              <p className="text-[11px] text-muted mt-4">Changes show on the next passport you issue. Passports already shared keep the details they were issued with.</p>
            </form>
          )}
        </section>

        <aside className="lg:col-span-5 space-y-6">
          <section className="bg-ink-dark text-white rounded-3xl p-5 sm:p-6" aria-labelledby="id-title" data-testid="identity-card">
            <span className="block font-mono text-[11px] tracking-widest text-white/50 mb-1.5">IDENTITY · DIGILOCKER</span>
            <h2 id="id-title" className="font-display text-xl font-bold tracking-tight mb-4">
              {identity?.verified ? "Owner identity verified." : "Identity not verified yet."}
            </h2>
            {identity ? (
              <div className="divide-y divide-line-dark">
                <div className="flex justify-between py-2.5 text-sm">
                  <span className="text-white/60">PAN</span>
                  <span className="font-mono" data-testid="identity-pan">
                    {maskPan(identity.ownerPan)}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 text-sm">
                  <span className="text-white/60">Aadhaar</span>
                  <span className="font-mono">{identity.ownerAadhaarMasked}</span>
                </div>
                <div className="flex justify-between py-2.5 text-sm">
                  <span className="text-white/60">Status</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#7be0a5]">
                    <span aria-hidden="true">✓</span> Verified
                    {verifiedOn ? ` · ${verifiedOn.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-white/60">
                Finish the identity step to verify your PAN and Aadhaar.{" "}
                <Link to="/onboarding" className="text-lime font-semibold underline">
                  Continue setup
                </Link>
              </p>
            )}
            <p className="text-[11px] text-white/40 mt-4">Your full PAN and Aadhaar numbers are never shown or shared with lenders.</p>
          </section>

          <section className="bg-white rounded-3xl border border-line p-5 sm:p-6" aria-labelledby="st-title">
            <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-1.5">ACCOUNT STATUS</span>
            <h2 id="st-title" className="sr-only">
              Account status
            </h2>
            <div className="divide-y divide-line">
              <Fact label="Verification checks" value={profile ? `${profile.progress.completed}/${profile.progress.total}` : "…"} testId="profile-progress" />
              <Fact label="Data-sharing consent" value={profile ? (profile.consentGiven ? "Given" : "Not given") : "…"} />
              <Fact label="Setup" value={profile ? (profile.onboardingComplete ? "Complete" : "In progress") : "…"} />
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              <Link to="/connect-data" className="px-3.5 py-2 rounded-xl border border-line text-xs font-semibold hover:border-ink">
                Data Sources →
              </Link>
              <Link to="/passport" className="px-3.5 py-2 rounded-xl border border-line text-xs font-semibold hover:border-ink">
                View passport →
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </Shell>
  );
}
