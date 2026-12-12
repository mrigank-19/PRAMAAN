import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { adminLogin } from "../../lib/adminAuth";
import { errorMessage } from "../../lib/useAsync";
import AuthLayout, { Field, FormError, PrimaryButton } from "../auth/AuthLayout";

export default function AdminLogin() {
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
      await adminLogin(email, password);
      navigate("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      admin
      title="Admin login"
      subtitle="PRAMAAN platform administration. For authorised staff only."
      footer={
        <>
          Business owner?{" "}
          <Link to="/login" className="font-semibold text-ink underline underline-offset-4">
            Log in here
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        <FormError message={error} />
        <Field id="email" label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        <Field id="password" label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        <PrimaryButton disabled={submitting}>{submitting ? "Logging in..." : "Log in"}</PrimaryButton>
      </form>
      <p className="mt-6 pt-5 border-t border-line text-xs text-muted-strong">
        Demo credentials: <span className="font-mono text-ink">admin@credbridge.demo</span> / <span className="font-mono text-ink">admin123</span>
      </p>
    </AuthLayout>
  );
}
