import { Link } from "react-router-dom";
import { logout } from "../lib/auth";
import { useNavigate } from "react-router-dom";

interface PlaceholderProps {
  title: string;
  stageNote: string;
}

// Stand-in for screens that land in later stages, so routing/auth works
// end-to-end before those screens exist.
export default function Placeholder({ title, stageNote }: PlaceholderProps) {
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/");
  }

  return (
    <div className="cb-placeholder-page">
      <h1>{title}</h1>
      <p style={{ color: "var(--cb-text-dim)", maxWidth: 420 }}>{stageNote}</p>
      <div style={{ display: "flex", gap: 12 }}>
        <Link to="/" className="cb-btn">
          Back to landing
        </Link>
        <button className="cb-btn" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </div>
  );
}
