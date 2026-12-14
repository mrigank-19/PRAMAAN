import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowTopRightIcon, Cross1Icon, HamburgerMenuIcon } from "@radix-ui/react-icons";
import { useStartFlow } from "./shared";

export default function Navbar() {
  const { signedIn } = useStartFlow();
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
        <a href="#protection">Privacy</a>
        <a href="#lenders">For lenders</a>
      </nav>
      <Link className="paper-login" to={signedIn ? "/dashboard" : "/login"}>
        {signedIn ? "Dashboard" : "Log in"} <ArrowTopRightIcon aria-hidden />
      </Link>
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
