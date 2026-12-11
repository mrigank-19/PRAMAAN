import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import { changePassword, fetchMe, logout, updateProfile } from "../lib/auth";
import { errorMessage, useAsync } from "../lib/useAsync";

export default function AccountSettings() {
  const navigate = useNavigate();
  const me = useAsync(fetchMe, []);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSaved, setPasswordSaved] = useState(false);

  useEffect(() => {
    if (me.data) {
      setFullName(me.data.fullName);
      setEmail(me.data.email);
      setMobile(me.data.mobile ?? "");
    }
  }, [me.data]);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setProfileError("");
    try {
      await updateProfile({ fullName, email, mobile });
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    } catch (err) {
      setProfileError(errorMessage(err));
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 2000);
    } catch (err) {
      setPasswordError(errorMessage(err));
    }
  }

  function handleLogout() {
    logout();
    navigate("/");
  }

  return (
    <AppShell>
      <h1>Account Settings</h1>
      {me.loading && <p>Loading...</p>}
      {me.error && <div className="cb-error">{me.error}</div>}

      {me.data && (
        <>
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
            {profileError && <div className="cb-error">{profileError}</div>}
            <button type="submit" className="cb-btn-primary">
              Save profile
            </button>
            {profileSaved && <p style={{ color: "var(--cb-accent)" }}>Saved.</p>}
          </form>

          <h3 style={{ marginTop: "2rem" }}>Change password</h3>
          <form onSubmit={handlePasswordChange} className="cb-form" style={{ maxWidth: 420 }}>
            <label>
              Current password
              <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
            </label>
            <label>
              New password
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </label>
            {passwordError && <div className="cb-error">{passwordError}</div>}
            <button type="submit" className="cb-btn-primary">
              Update password
            </button>
            {passwordSaved && <p style={{ color: "var(--cb-accent)" }}>Password updated.</p>}
          </form>

          <h3 style={{ marginTop: "2rem" }}>Session</h3>
          <button className="cb-btn" onClick={handleLogout}>
            Log out
          </button>
        </>
      )}
    </AppShell>
  );
}
