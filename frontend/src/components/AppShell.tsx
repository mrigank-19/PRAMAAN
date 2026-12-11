import { NavLink, useNavigate } from "react-router-dom";
import { logout } from "../lib/auth";
import { listSmes } from "../lib/verification";
import { getDemoSmeId, setDemoSmeId } from "../lib/demoSme";
import { useState } from "react";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/connect-data", label: "Connect Data" },
  { to: "/verification", label: "Verification Centre" },
  { to: "/credit-profile", label: "Credit Profile" },
  { to: "/sharing", label: "Sharing & Access" },
  { to: "/business-profile", label: "Business Profile" },
  { to: "/settings", label: "Settings" },
];

// Minimal app shell for Stage 3+. Gets a real sidebar once the designs land;
// for now it's just enough structure to move between screens.
export default function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [smeId, setSmeId] = useState(getDemoSmeId());
  const smes = listSmes();

  function handleSmeChange(id: string) {
    setDemoSmeId(id);
    setSmeId(id);
    // Re-render pages that read the demo SME from localStorage.
    window.location.reload();
  }

  function handleLogout() {
    logout();
    navigate("/");
  }

  return (
    <div style={{ minHeight: "100vh" }}>
      <nav className="cb-nav cb-container">
        <div className="cb-logo">CredBridge</div>
        <div className="cb-nav-links">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className="cb-btn"
              style={({ isActive }) => ({
                background: isActive ? "var(--cb-accent)" : undefined,
                borderColor: isActive ? "var(--cb-accent)" : undefined,
              })}
            >
              {item.label}
            </NavLink>
          ))}
          <select
            value={smeId}
            onChange={(e) => handleSmeChange(e.target.value)}
            title="Demo business data (stand-in until the backend links a real account)"
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              border: "1px solid var(--cb-border)",
              background: "var(--cb-surface)",
              color: "var(--cb-text)",
            }}
          >
            {smes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.business_name}
              </option>
            ))}
          </select>
          <button className="cb-btn" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </nav>
      <div className="cb-container cb-section-tight">{children}</div>
    </div>
  );
}
