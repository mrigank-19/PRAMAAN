import { NavLink, useNavigate } from "react-router-dom";
import { adminLogout } from "../lib/adminAuth";

const NAV_ITEMS = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/analytics", label: "Analytics" },
  { to: "/admin/loans", label: "Loan Applications" },
  { to: "/admin/smes", label: "SME Management" },
  { to: "/admin/verification", label: "Data Verification" },
  { to: "/admin/consent", label: "Consent & Audit" },
  { to: "/admin/system", label: "System" },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();

  function handleLogout() {
    adminLogout();
    navigate("/admin/login");
  }

  return (
    <div style={{ minHeight: "100vh" }}>
      <nav className="cb-nav cb-container">
        <div className="cb-logo">CredBridge Admin</div>
        <div className="cb-nav-links">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className="cb-btn"
              style={({ isActive }) => ({
                background: isActive ? "var(--cb-accent)" : undefined,
                borderColor: isActive ? "var(--cb-accent)" : undefined,
              })}
            >
              {item.label}
            </NavLink>
          ))}
          <button className="cb-btn" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </nav>
      <div className="cb-container cb-section-tight">{children}</div>
    </div>
  );
}
