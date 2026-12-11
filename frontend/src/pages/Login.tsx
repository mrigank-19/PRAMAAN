import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getStoredUser, login } from "../lib/auth";
import { isOnboardingComplete } from "../lib/business";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const user = login(email, password);
    if (!user) {
      const existing = getStoredUser();
      setError(
        existing
          ? "Email or password is incorrect."
          : "No account found yet in this browser. Sign up first."
      );
      return;
    }
    // Returning users with finished onboarding go straight to the dashboard.
    // Anyone who signed up but left onboarding partway resumes it here.
    navigate(isOnboardingComplete() ? "/dashboard" : "/onboarding");
  }

  return (
    <div className="cb-auth-page">
      <div className="cb-auth-card cb-card">
        <h1>Log in</h1>
        <p className="cb-subtitle">Welcome back.</p>
        <form onSubmit={handleSubmit}>
          {error && <div className="cb-error">{error}</div>}
          <div className="cb-field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          <div className="cb-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
          <button className="cb-btn cb-btn-primary" type="submit" style={{ width: "100%" }}>
            Log in
          </button>
        </form>
        <div className="cb-form-footer">
          New to CredBridge? <Link to="/">Go to homepage</Link>
        </div>
      </div>
    </div>
  );
}
