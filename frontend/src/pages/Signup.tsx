import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { sendOtp, signUp, startSession, verifyOtp } from "../lib/auth";
import { resetBusinessProfile } from "../lib/business";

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

  function handleOtpSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!verifyOtp(otp)) {
      setError("Enter the 6-digit code (any 6 digits work in this demo build).");
      return;
    }
    resetBusinessProfile(); // don't inherit onboarding progress from a prior test account
    signUp({ fullName, email, mobile, password });
    startSession();
    // Stage 2 (business onboarding) isn't built yet.
    navigate("/onboarding");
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
              <button className="cb-btn cb-btn-primary" type="submit" style={{ width: "100%" }}>
                Verify &amp; continue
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
