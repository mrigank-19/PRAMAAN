import { NavLink, useNavigate } from "react-router-dom";
import { logout } from "../lib/auth";
import { fetchBusiness } from "../lib/business";
import { useAsync } from "../lib/useAsync";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/connect-data", label: "Connect Data" },
  { to: "/verification", label: "Verification Centre" },
  { to: "/credit-profile", label: "Credit Profile" },
  { to: "/sharing", label: "Sharing & Access" },
  { to: "/business-profile", label: "Business Profile" },
  { to: "/settings", label: "Settings" },
];

// Minimal app shell. Gets a real sidebar once the designs land.
export default function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const business = useAsync(fetchBusiness, []);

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
          {business.data?.details && (
            <span style={{ color: "var(--cb-text-dim)", alignSelf: "center" }}>
              {business.data.details.businessName}
            </span>
          )}
          <button className="cb-btn" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </nav>
      <div className="cb-container cb-section-tight">{children}</div>
    </div>
  );
}
