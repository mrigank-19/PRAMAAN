import { FormEvent, type ReactNode, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Shell from "./Shell";
import { Field, FormError } from "../auth/AuthLayout";
import { changePassword, fetchMe, logout, SessionUser, updateProfile } from "../../lib/auth";
import { clearShellInfo } from "../../lib/session";
import { errorMessage } from "../../lib/useAsync";

function Card({ label, title, children, testId }: { label: string; title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="bg-white rounded-3xl border border-line p-5 sm:p-7" data-testid={testId}>
      <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-1.5">{label}</span>
      <h2 className="font-display text-xl font-bold tracking-tight mb-5">{title}</h2>
      {children}
    </section>
  );
}

function Saved({ show, text, testId }: { show: boolean; text: string; testId: string }) {
  if (!show) return null;
  return (
    <span role="status" className="text-sm font-semibold text-ok" data-testid={testId}>
      ✓ {text}
    </span>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const [me, setMe] = useState<SessionUser | null>(null);
  const [loadError, setLoadError] = useState("");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    fetchMe()
      .then((u) => {
        setMe(u);
        setFullName(u.fullName);
        setEmail(u.email);
        setMobile(u.mobile ?? "");
      })
      .catch((e) => setLoadError(errorMessage(e)));
  }, []);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileError("");
    if (!fullName.trim()) return setProfileError("Enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setProfileError("Enter a valid email address.");
    if (mobile.replace(/\D/g, "").length < 10) return setProfileError("Enter a 10-digit mobile number.");
    setSavingProfile(true);
    try {
      const u = await updateProfile({ fullName: fullName.trim(), email: email.trim(), mobile: mobile.trim() });
      setMe(u);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } catch (err) {
      setProfileError(errorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.length < 6) return setPasswordError("New password must be at least 6 characters.");
    if (newPassword !== confirmPassword) return setPasswordError("The two new passwords don't match.");
    if (newPassword === currentPassword) return setPasswordError("Pick a password different from your current one.");
    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 2500);
    } catch (err) {
      setPasswordError(errorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  }

  function handleLogout() {
    logout();
    clearShellInfo();
    navigate("/");
  }

  const initials = (me?.fullName ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <Shell title="Account Settings." subtitle="Your sign-in details and password.">
      <FormError message={loadError} />
      {!me && !loadError && <div className="h-72 rounded-3xl bg-white border border-line animate-pulse" />}
      {me && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <Card label="PROFILE" title="Your details." testId="profile-card">
              <form onSubmit={saveProfile} noValidate>
                <Field id="fullName" label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required />
                <div className="grid sm:grid-cols-2 gap-x-4">
                  <Field id="email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
                  <Field id="mobile" label="Mobile" inputMode="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} autoComplete="tel" required />
                </div>
                <FormError message={profileError} />
                <div className="flex items-center gap-3">
                  <button type="submit" disabled={savingProfile} className="px-5 py-3 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black disabled:opacity-50" data-testid="profile-save">
                    {savingProfile ? "Saving…" : "Save profile"}
                  </button>
                  <Saved show={profileSaved} text="Saved" testId="profile-saved" />
                </div>
              </form>
            </Card>

            <Card label="SECURITY" title="Change password." testId="password-card">
              <form onSubmit={savePassword} noValidate>
                <Field id="currentPassword" label="Current password" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" required />
                <div className="grid sm:grid-cols-2 gap-x-4">
                  <Field id="newPassword" label="New password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" hint="At least 6 characters" required />
                  <Field id="confirmPassword" label="Confirm new password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required />
                </div>
                <FormError message={passwordError} />
                <div className="flex items-center gap-3">
                  <button type="submit" disabled={savingPassword} className="px-5 py-3 rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black disabled:opacity-50" data-testid="password-save">
                    {savingPassword ? "Updating…" : "Update password"}
                  </button>
                  <Saved show={passwordSaved} text="Password updated" testId="password-saved" />
                </div>
              </form>
            </Card>
          </div>

          <aside className="lg:col-span-5 space-y-6">
            <section className="bg-ink-dark text-white rounded-3xl p-5 sm:p-6">
              <div className="flex items-center gap-3 mb-5">
                <span className="w-12 h-12 rounded-full bg-lime text-ink font-display font-extrabold flex items-center justify-center" aria-hidden="true">
                  {initials || "?"}
                </span>
                <div className="min-w-0">
                  <span className="block font-semibold truncate" data-testid="settings-name">
                    {me.fullName}
                  </span>
                  <span className="block text-xs text-white/50 truncate">{me.email}</span>
                </div>
              </div>
              <div className="divide-y divide-line-dark text-sm">
                <div className="flex justify-between py-2.5">
                  <span className="text-white/60">Role</span>
                  <span>Business owner</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-white/60">Mobile</span>
                  <span className="font-mono">{me.mobile}</span>
                </div>
              </div>
            </section>
            <section className="bg-white rounded-3xl border border-line p-5 sm:p-6">
              <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-1.5">SESSION</span>
              <p className="text-sm text-muted-strong mb-4">Signing out removes your session from this browser.</p>
              <button type="button" onClick={handleLogout} className="px-5 py-3 rounded-xl border border-line text-sm font-semibold hover:border-bad hover:text-bad" data-testid="logout">
                Log out
              </button>
            </section>
          </aside>
        </div>
      )}
    </Shell>
  );
}
