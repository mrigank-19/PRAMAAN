import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import { getStoredUser, updateUser, changePassword, logout } from "../lib/auth";

export default function AccountSettings() {
  const navigate = useNavigate();
  const user = getStoredUser();

  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [mobile, setMobile] = useState(user?.mobile ?? "");
  const [profileSaved, setProfileSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);

  function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    updateUser({ fullName, email, mobile });
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2000);
  }

  function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    const ok = changePassword(currentPassword, newPassword);
    if (!ok) {
      setPasswordError("Current password is incorrect.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setPasswordSaved(true);
    setTimeout(() => setPasswordSaved(false), 2000);
  }

  function handleLogout() {
    logout();
    navigate("/");
  }

  if (!user) {
    return (
      <AppShell>
        <p className="cb-muted">No account found.</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1>Account Settings</h1>

      <h3>Profile</h3>
      <form onSubmit={handleProfileSave} className="cb-form" style={{ maxWidth: 420 }}>
        <label>
          Full name
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </label>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Mobile
          <input value={mobile} onChange={(e) => setMobile(e.target.value)} required />
        </label>
        <button type="submit" className="cb-btn-primary">
          Save profile
        </button>
        {profileSaved && <p style={{ color: "var(--cb-accent)" }}>Saved.</p>}
      </form>

      <h3 style={{ marginTop: "2rem" }}>Change password</h3>
      <form onSubmit={handlePasswordChange} className="cb-form" style={{ maxWidth: 420 }}>
        <label>
          Current password
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </label>
        <label>
          New password
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </label>
        {passwordError && <p className="cb-error">{passwordError}</p>}
        <button type="submit" className="cb-btn-primary">
          Update password
        </button>
        {passwordSaved && <p style={{ color: "var(--cb-accent)" }}>Password updated.</p>}
      </form>

      <h3 style={{ marginTop: "2rem" }}>Session</h3>
      <button className="cb-btn" onClick={handleLogout}>
        Log out
      </button>
    </AppShell>
  );
}
