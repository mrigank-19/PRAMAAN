import { useState } from "react";
import { Link } from "react-router-dom";
import { savePrefillName } from "../../lib/prefill";
import Passport from "./Passport";
import { ArrowIcon, useStartFlow } from "./shared";

export default function Closing({ onSandbox }: { onSandbox: () => void }) {
  const { go, signedIn } = useStartFlow();
  const [name, setName] = useState("");
  const display = name.trim() || "Meera Foods";

  return (
    <section id="personalise" aria-labelledby="name-title" className="story-end">
      <div className="story-frame">
        <div className="story-copy">
          <h2 id="name-title">Put your name on it.</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!signedIn) savePrefillName(name.trim());
              go();
            }}
          >
            <label className="sr-only" htmlFor="business-name">
              Business name
            </label>
            <input
              id="business-name"
              autoComplete="organization"
              value={name}
              maxLength={48}
              placeholder="Meera Foods"
              onChange={(e) => setName(e.target.value)}
              aria-describedby="name-note"
            />
            <button type="submit">
              {signedIn ? "Open dashboard" : "Get started"} <ArrowIcon />
            </button>
            <p className="sr-only" id="name-note">
              Preview only. No documents needed.
            </p>
          </form>
        </div>
        <div className="bound-stage">
          <Passport name={display} />
          <output className="sr-only" htmlFor="business-name">
            Passport cover for {display}
          </output>
        </div>
      </div>
      <footer id="resources">
        <a href="#top" className="paper-brand">
          <img src="/pramaan-mark.png" width="53" height="48" alt="" />
          PRAMAAN
        </a>
        <nav aria-label="Footer">
          <a href="#how-it-works">Product</a>
          <a href="#lenders">For lenders</a>
          <a href="#protection">Privacy</a>
          <Link to={signedIn ? "/dashboard" : "/login"}>{signedIn ? "Dashboard" : "Log in"}</Link>
          <Link to="/verify">Verify a passport</Link>
          <button type="button" onClick={onSandbox}>
            Fraud demo
          </button>
        </nav>
      </footer>
    </section>
  );
}
