import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminLogin } from "../../lib/adminAuth";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (adminLogin(email, password)) {
      navigate("/admin");
    } else {
      setError("Invalid admin credentials.");
    }
  }

  return (
    <div className="cb-auth-page">
      <div className="cb-auth-card">
        <h1>Admin Login</h1>
        <p className="cb-muted">CredBridge platform administration</p>
        <form onSubmit={handleSubmit} className="cb-form">
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@credbridge.demo"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </label>
          {error && <p className="cb-error">{error}</p>}
          <button type="submit" className="cb-btn-primary">
            Log in
          </button>
        </form>
        <p className="cb-muted" style={{ marginTop: "1rem", fontSize: "0.85rem" }}>
          Demo credentials: admin@credbridge.demo / admin123
        </p>
      </div>
    </div>
  );
}
