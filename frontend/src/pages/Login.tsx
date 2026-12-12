import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../lib/auth";
import { fetchBusiness } from "../lib/business";
import { errorMessage } from "../lib/useAsync";
import AuthLayout, { Field, FormError, PrimaryButton } from "./auth/AuthLayout";
import { IDLE_NOTICE_KEY } from "../components/IdleLogout";
import { ArrowIcon } from "./landing/shared";

const DEMO_ACCOUNTS = ["sunrise@demo.in", "apex@demo.in", "newventure@demo.in"];

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [idleNotice] = useState(() => sessionStorage.getItem(IDLE_NOTICE_KEY) === "1");
  useEffect(() => {
    sessionStorage.removeItem(IDLE_NOTICE_KEY);
  }, []);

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
    <AuthLayout
      title="Log in"
      subtitle="Welcome back. Pick up where you left off."
      footer={
        <>
          New to PRAMAAN?{" "}
          <Link to="/signup" className="font-semibold text-ink underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        {idleNotice && (
          <p role="status" className="mb-4 px-4 py-3 rounded-xl bg-warn/10 border border-warn/30 text-sm" data-testid="idle-notice">
            You were signed out after 15 minutes of inactivity. Please log in again.
          </p>
        )}
        <FormError message={error} />
        <Field id="email" label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <Field
          id="password"
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        <PrimaryButton disabled={submitting}>
          {submitting ? "Logging in..." : "Log in"}
          {!submitting && <ArrowIcon />}
        </PrimaryButton>
      </form>

      <div className="mt-7 pt-6 border-t border-line">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted mb-3">Demo accounts • password demo1234</p>
        <div className="flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => {
                setEmail(a);
                setPassword("demo1234");
                setError("");
              }}
              className="px-3 py-1.5 rounded-lg bg-section border border-line hover:border-ink font-mono text-[11px] text-ink transition-colors"
            >
              {a}
            </button>
          ))}
        </div>
      </div>
    </AuthLayout>
  );
}
