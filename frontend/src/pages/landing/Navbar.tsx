import { useState } from "react";
import { Link } from "react-router-dom";
import { isAuthenticated } from "../../lib/auth";
import { Cross1Icon, HamburgerMenuIcon } from "@radix-ui/react-icons";

export default function Navbar() {
  const signedIn = isAuthenticated();
  const [open, setOpen] = useState(false);
  return (
    <header
      id="top"
      className="paper-nav"
      data-testid="landing-nav"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <a className="paper-brand" href="#top" onClick={() => setOpen(false)}>
        <img src="/pramaan-mark.png" width="53" height="48" alt="" />
        PRAMAAN
      </a>
      <nav id="paper-links" aria-label="Main" data-open={open} onClick={() => setOpen(false)}>
        <a href="#how-it-works">Product</a>
        <a href="#lenders">Lenders</a>
        <a href="#personalise">Customers</a>
        <a href="#resources">Resources</a>
      </nav>
      <div className="nav-actions">
        <Link className="account-link" to={signedIn ? "/dashboard" : "/login"}>
          {signedIn ? "Dashboard" : "Log in"}
        </Link>
        <a onClick={() => setOpen(false)} className="paper-login" href="#how-it-works">
          Try the demo
        </a>
      </div>
      <button
        className="paper-menu"
        aria-expanded={open}
        aria-controls="paper-links"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen(!open)}
      >
        {open ? <Cross1Icon /> : <HamburgerMenuIcon />}
      </button>
    </header>
  );
}
