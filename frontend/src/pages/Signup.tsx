import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { sendOtp, signUp, verifyOtp } from "../lib/auth";
import { errorMessage } from "../lib/useAsync";

type SignupStage = "details" | "otp";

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

  return (
    <div className="cb-auth-page">
      <div className="cb-auth-card cb-card">
        {stage === "details" ? (
          <>
            <h1>Create your account</h1>
            <p className="cb-subtitle">Takes about a minute.</p>
            <form onSubmit={handleDetailsSubmit}>
              {error && <div className="cb-error">{error}</div>}
              <div className="cb-field">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                />
              </div>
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
                <label htmlFor="mobile">Mobile number</label>
                <input
                  id="mobile"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  autoComplete="tel"
                />
              </div>
              <div className="cb-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
              <button className="cb-btn cb-btn-primary" type="submit" style={{ width: "100%" }}>
                Continue
              </button>
            </form>
          </>
        ) : (
          <>
            <h1>Verify your account</h1>
            <p className="cb-subtitle">
              Enter the 6-digit code sent to {mobile}. (Demo build: any 6 digits work.)
            </p>
            <form onSubmit={handleOtpSubmit}>
              {error && <div className="cb-error">{error}</div>}
              <div className="cb-field">
                <label htmlFor="otp">Verification code</label>
                <input
                  id="otp"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  maxLength={6}
                  inputMode="numeric"
                />
              </div>
              <button className="cb-btn cb-btn-primary" type="submit" style={{ width: "100%" }} disabled={submitting}>
                {submitting ? "Creating account..." : "Verify & continue"}
              </button>
            </form>
          </>
        )}
        <div className="cb-form-footer">
          Already have an account? <Link to="/login">Log in</Link>
        </div>
      </div>
    </div>
  );
}
