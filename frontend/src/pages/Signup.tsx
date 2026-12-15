import { readPrefillName } from "../lib/prefill";
import { EnvelopeClosedIcon, PersonIcon, MobileIcon, LockClosedIcon, CheckIcon } from "@radix-ui/react-icons";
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
    <ol className="signup-steps" aria-label="Sign-up steps">
      {items.map((it, i) => {
        const done = stage === "otp" && it.key === "details";
        return (
          <li key={it.key} aria-current={it.key === stage ? "step" : undefined}>
            <span>{done ? <CheckIcon aria-label="Completed" /> : i + 1}</span>
            {it.label}
          </li>
        );
      })}
    </ol>
  );
}

export default function Signup() {
  const navigate = useNavigate();
  const [businessName] = useState(readPrefillName);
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
      Already have an account? <Link to="/login">Log in</Link>
    </>
  );

  if (stage === "otp") {
    return (
      <AuthLayout
        businessName={businessName}
        title="Verify your mobile"
        subtitle={`Use any 6 digits for ${mobile} in this demo. No SMS will be sent.`}
        footer={footer}
      >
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
            style={{
              letterSpacing: "0.5em",
              fontFamily: "var(--font-mono)",
              fontSize: "1.125rem",
              textAlign: "center",
            }}
          />
          <PrimaryButton disabled={submitting}>
            {submitting ? "Creating account..." : "Verify & continue"}
            {!submitting && <ArrowIcon />}
          </PrimaryButton>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              setError("");
              setStage("details");
            }}
            className="change-details"
          >
            ← Change my details
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      businessName={businessName}
      title="Create your account"
      subtitle={
        businessName
          ? "Set up a passport for " + businessName + "."
          : "Start with your details. Add your business next."
      }
      footer={footer}
    >
      <Steps stage={stage} />
      <form onSubmit={handleDetailsSubmit}>
        <FormError message={error} />
        <Field
          icon={<PersonIcon />}
          placeholder="Your full name"
          required
          id="fullName"
          label="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
        />
        <Field
          icon={<EnvelopeClosedIcon />}
          placeholder="you@company.com"
          required
          id="email"
          label="Email address"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
        <Field
          icon={<MobileIcon />}
          placeholder="Your mobile number"
          required
          id="mobile"
          label="Mobile number"
          type="tel"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          autoComplete="tel"
        />
        <Field
          icon={<LockClosedIcon />}
          placeholder="Create a password"
          required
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
