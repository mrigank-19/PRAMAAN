import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../lib/auth";
import { fetchBusiness } from "../lib/business";
import { errorMessage } from "../lib/useAsync";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      // Returning users with finished onboarding go straight to the dashboard.
      // Anyone who signed up but left onboarding partway resumes it here.
      const business = await fetchBusiness();
      navigate(business.onboardingComplete ? "/dashboard" : "/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : errorMessage(err));
    } finally {
      setSubmitting(false);
    }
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
          <button className="cb-btn cb-btn-primary" type="submit" style={{ width: "100%" }} disabled={submitting}>
            {submitting ? "Logging in..." : "Log in"}
          </button>
        </form>
        <div className="cb-form-footer">
          New to CredBridge? <Link to="/">Go to homepage</Link>
        </div>
        <div className="cb-form-footer" style={{ color: "var(--cb-text-dim)", fontSize: "0.85rem" }}>
          Demo accounts (password <code>demo1234</code>): sunrise@demo.in, apex@demo.in, newventure@demo.in
        </div>
      </div>
    </div>
  );
}
