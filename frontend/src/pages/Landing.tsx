import { Link, useNavigate } from "react-router-dom";
import { hasCompletedIntro } from "../lib/auth";

export default function Landing() {
  const navigate = useNavigate();

  function handleGetStarted() {
    navigate(hasCompletedIntro() ? "/signup" : "/intro");
  }

  return (
    <div>
      <nav className="cb-nav cb-container">
        <div className="cb-logo">CredBridge</div>
        <div className="cb-nav-links">
          <a href="#how-it-works">How it works</a>
          <a href="#faq">FAQ</a>
          <Link to="/login" className="cb-btn">
            Log in
          </Link>
        </div>
      </nav>

      <header className="cb-section cb-container cb-hero">
        <h1>Your business has a financial story. Let's make lenders see it.</h1>
        <p>
          Even without audited financial statements, your bank transactions, invoices, GST
          records and business activity tell a story about your business. CredBridge brings
          that evidence together into a verified, explainable Digital Business Passport.
        </p>
        <div className="cb-hero-ctas">
          <button className="cb-btn cb-btn-primary" onClick={handleGetStarted}>
            Get Started
          </button>
          <a href="#how-it-works" className="cb-btn">
            How It Works
          </a>
        </div>
      </header>

      <section className="cb-section cb-container">
        <h2>The problem</h2>
        <p>
          Traditional credit assessment overlooks unaudited SMEs. Good businesses with real
          revenue get rejected or overcharged because checking them costs almost as much as
          checking a large business, for a much smaller loan.
        </p>
      </section>

      <section className="cb-section cb-container">
        <h2>Our solution</h2>
        <p>
          Turn scattered business records &mdash; bank statements, GST filings, invoices,
          shipping records, utility bills &mdash; into one verified, explainable Digital
          Business Passport you control.
        </p>
      </section>

      <section id="how-it-works" className="cb-section cb-container">
        <h2>How it works</h2>
        <div className="cb-grid-3">
          <div className="cb-card">
            <div className="cb-badge">Step 1</div>
            <h3>Connect</h3>
            <p>Bring your business records together, with your consent.</p>
          </div>
          <div className="cb-card">
            <div className="cb-badge">Step 2</div>
            <h3>Verify</h3>
            <p>We cross-check invoices, payments, shipments and other records.</p>
          </div>
          <div className="cb-card">
            <div className="cb-badge">Step 3</div>
            <h3>Share</h3>
            <p>Generate an explainable credit profile and share it with lenders you choose.</p>
          </div>
        </div>
      </section>

      <section className="cb-section cb-container">
        <h2>Key features</h2>
        <div className="cb-grid-2">
          <div className="cb-card">
            <h3>Cash-flow analysis</h3>
            <p>Real cash flow from your own bank activity, not just declared income.</p>
          </div>
          <div className="cb-card">
            <h3>Cross-source verification</h3>
            <p>Invoices, bank credits, shipments and tax filings checked against each other.</p>
          </div>
          <div className="cb-card">
            <h3>Explainable scoring</h3>
            <p>Every score comes with plain-language reasons, not a black box.</p>
          </div>
          <div className="cb-card">
            <h3>Trust &amp; security</h3>
            <p>Consent-based sharing, selective disclosure, and data protection built in.</p>
          </div>
        </div>
      </section>

      <section className="cb-section cb-container">
        <h2>Benefits</h2>
        <p>
          Easier financial documentation and a reusable business identity you share once and
          use with many lenders.
        </p>
        <button className="cb-btn cb-btn-primary" onClick={handleGetStarted}>
          Get Started
        </button>
      </section>

      <section id="faq" className="cb-section cb-container">
        <h2>FAQ</h2>
        <div className="cb-card" style={{ marginBottom: 12 }}>
          <strong>Do I need audited financial statements?</strong>
          <p>No. CredBridge is built for businesses without them.</p>
        </div>
        <div className="cb-card" style={{ marginBottom: 12 }}>
          <strong>Who can see my data?</strong>
          <p>Only lenders you choose to share your passport with, for as long as you allow.</p>
        </div>
        <div className="cb-card">
          <strong>Does this guarantee a loan?</strong>
          <p>No. It gives lenders a verified, explainable picture of your business so they can
          decide faster and more fairly.</p>
        </div>
      </section>

      <footer className="cb-footer cb-container">CredBridge &mdash; demo build</footer>
    </div>
  );
}
