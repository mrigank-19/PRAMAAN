import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { sendOtp, signUp, verifyOtp } from "../lib/auth";
import { errorMessage } from "../lib/useAsync";
import AuthLayout, { Field, FormError, PrimaryButton } from "./auth/AuthLayout";
import { ArrowIcon } from "./landing/shared";

type SignupStage = "details" | "otp";

function Steps({ stage }: { stage: SignupStage }) {
  const items: { key: SignupStage; label: string }[] = [
    { key: "details", label: "Your details" },
    { key: "otp", label: "Verify mobile" },
  ];
  return (
    <ol className="flex items-center gap-2 mb-6" aria-label="Sign-up steps">
      {items.map((it, i) => {
        const active = it.key === stage;
        const done = stage === "otp" && it.key === "details";
        return (
          <li key={it.key} className="flex items-center gap-2">
            <span
              className={`font-mono text-[11px] font-bold px-2 py-1 rounded-lg ${
                active ? "bg-ink text-lime" : done ? "bg-ok/15 text-ink" : "bg-section text-muted"
              }`}
              aria-current={active ? "step" : undefined}
            >
              {done ? "✓" : `0${i + 1}`}
            </span>
            <span className={`text-xs font-semibold ${active ? "text-ink" : "text-muted"}`}>{it.label}</span>
            {i === 0 && <span className="w-6 h-px bg-line mx-1" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

export default function Signup() {
  const navigate = useNavigate();
  const [stage, setStage] = useState<SignupStage>("details");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleDetailsSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!fullName || !email || !mobile || !password) {
      setError("All fields are required.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    sendOtp(mobile); // mock: always "succeeds"
    setOtp("");
    setStage("otp");
  }

  async function handleOtpSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!verifyOtp(otp)) {
      setError("Enter the 6-digit code (any 6 digits work in this demo build).");
      return;
    }
    setSubmitting(true);
    try {
      await signUp({ fullName, email, mobile, password });
      navigate("/onboarding");
    } catch (err) {
      setError(errorMessage(err));
      setStage("details");
    } finally {
      setSubmitting(false);
    }
  }

  const footer = (
    <>
      Already have an account?{" "}
      <Link to="/login" className="font-semibold text-ink underline underline-offset-4">
        Log in
      </Link>
    </>
  );

  if (stage === "otp") {
    return (
      <AuthLayout title="Verify your mobile" subtitle={`Enter the 6-digit code sent to ${mobile}. Demo build: any 6 digits work.`} footer={footer}>
        <Steps stage={stage} />
        <form onSubmit={handleOtpSubmit} noValidate>
          <FormError message={error} />
          <Field
            id="otp"
            label="Verification code"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            maxLength={6}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            placeholder="••••••"
            style={{ letterSpacing: "0.5em", fontFamily: "var(--font-mono)", fontSize: "1.125rem", textAlign: "center" }}
          />
          <PrimaryButton disabled={submitting}>
            {submitting ? "Creating account..." : "Verify & continue"}
            {!submitting && <ArrowIcon />}
          </PrimaryButton>
          <button
            type="button"
            onClick={() => {
              setError("");
              setStage("details");
            }}
            className="w-full mt-3 py-2 text-xs font-semibold text-muted-strong hover:text-ink transition-colors"
          >
            ← Change my details
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" subtitle="Takes about a minute. Next, you'll add your business details." footer={footer}>
      <Steps stage={stage} />
      <form onSubmit={handleDetailsSubmit}>
        <FormError message={error} />
        <Field id="fullName" label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
        <Field id="email" label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <Field id="mobile" label="Mobile number" type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} autoComplete="tel" />
        <Field
          id="password"
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          hint="At least 6 characters."
        />
        <PrimaryButton>
          Continue <ArrowIcon />
        </PrimaryButton>
      </form>
    </AuthLayout>
  );
}
