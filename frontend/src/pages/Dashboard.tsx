import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell";
import { fetchBusiness } from "../lib/business";
import { fetchScore } from "../lib/scoring";
import { fetchAllMatches, fetchOffers } from "../lib/offers";
import { fetchPassport, generatePassport, Passport, retryAnchor } from "../lib/passport";
import { fetchSharing } from "../lib/sharing";
import { applyForLoan, fetchMyLoans } from "../lib/loans";
import { inr } from "../lib/format";
import { errorMessage, useAsync } from "../lib/useAsync";

export default function Dashboard() {
  const business = useAsync(fetchBusiness, []);
  const progress = business.data?.progress;
  const complete = progress?.isComplete ?? false;

  // Score, offers and passport only matter once verification is complete.
  const score = useAsync(async () => (complete ? fetchScore() : null), [complete]);
  const offersState = useAsync(async () => (complete ? fetchOffers() : []), [complete]);
  const matchesState = useAsync(async () => (complete ? fetchAllMatches() : []), [complete]);
  const [showWhy, setShowWhy] = useState(false);
  const passportState = useAsync(fetchPassport, []);
  const sharing = useAsync(fetchSharing, []);
  const myLoans = useAsync(fetchMyLoans, []);
  const [applying, setApplying] = useState<string | null>(null);
  const [loanError, setLoanError] = useState("");

  const [generated, setGenerated] = useState<Passport | null>(null);
  const [passportError, setPassportError] = useState("");
  const [generating, setGenerating] = useState(false);
  const passport = generated ?? passportState.data;
  const sharedCount = (sharing.data ?? []).filter((l) => l.shared).length;
  const result = score.data;
  const offers = offersState.data ?? [];
  const scoreLoading = complete && !result && !score.error;

  // While the fingerprint is being written to the blockchain, check back every couple of seconds.
  const anchoring = passport?.chainStatus === "pending";
  useEffect(() => {
    if (!anchoring) return;
    const t = setInterval(async () => {
      try {
        const p = await fetchPassport();
        if (p) setGenerated(p);
      } catch {
        /* keep the last known state */
      }
    }, 2500);
    return () => clearInterval(t);
  }, [anchoring]);

  async function handleApply(lenderId: string, amount: number) {
    setApplying(lenderId);
    setLoanError("");
    try {
      await applyForLoan(lenderId, amount);
      myLoans.reload();
    } catch (e) {
      setLoanError(errorMessage(e));
    } finally {
      setApplying(null);
    }
  }

  async function handleRetryAnchor() {
    try {
      setGenerated(await retryAnchor());
    } catch (e) {
      setPassportError(errorMessage(e));
    }
  }

  async function handleGeneratePassport() {
    setGenerating(true);
    setPassportError("");
    try {
      setGenerated(await generatePassport());
    } catch (e) {
      setPassportError(errorMessage(e));
    } finally {
      setGenerating(false);
    }
  }

  return (
    <AppShell>
      <h1>Dashboard</h1>
      {business.error && <div className="cb-error">{business.error}</div>}
      {business.loading && <p>Loading...</p>}

      {progress && (
        <div className="cb-card" style={{ marginTop: 16, marginBottom: 20, position: "relative" }}>
          <h2 style={{ marginTop: 0 }}>Digital Business Passport</h2>

          {!complete && (
            <>
              <div style={{ filter: "blur(6px)", userSelect: "none", pointerEvents: "none" }}>
                <p>{business.data?.details?.businessName}</p>
                <p style={{ fontSize: "2rem", fontWeight: 700 }}>87</p>
                <p>Confirmed by 12 verified records</p>
              </div>
              <div style={{ marginTop: 12 }}>
                <div
                  style={{
                    background: "var(--cb-bg)",
                    borderRadius: 8,
                    height: 10,
                    overflow: "hidden",
                    border: "1px solid var(--cb-border)",
                  }}
                >
                  <div
                    style={{
                      width: `${(progress.completed / progress.total) * 100}%`,
                      background: "var(--cb-accent)",
                      height: "100%",
                    }}
                  />
                </div>
                <p style={{ color: "var(--cb-text-dim)", marginBottom: 0 }}>
                  {progress.completed} of {progress.total} verification steps completed.
                </p>
                <Link to="/connect-data" className="cb-btn cb-btn-primary" style={{ marginTop: 12, display: "inline-block" }}>
                  Finish connecting data
                </Link>
              </div>
            </>
          )}

          {scoreLoading && <p>Loading your passport...</p>}

          {complete && score.error && (
            <div style={{ borderLeft: "3px solid var(--cb-danger)", paddingLeft: 12 }}>
              <strong>Couldn't load the score</strong>
              <p>{score.error}</p>
            </div>
          )}

          {complete && result?.excluded && (
            <div style={{ borderLeft: "3px solid var(--cb-danger)", paddingLeft: 12 }}>
              <strong style={{ color: "var(--cb-danger)" }}>Excluded from scoring</strong>
              <p>{result.exclusion_reason}</p>
            </div>
          )}

          {complete && result && !result.excluded && (
            <>
              <p style={{ fontSize: "2.2rem", fontWeight: 700, margin: "4px 0" }}>
                {result.net_score}
                <span style={{ fontSize: "1rem", color: "var(--cb-text-dim)", fontWeight: 400 }}>
                  {" "}
                  net score ({result.base_score} base {result.macro_adjustment >= 0 ? "+" : ""}
                  {result.macro_adjustment} macro)
                </span>
              </p>
              {passport ? (
                <div style={{ color: "var(--cb-text-dim)" }}>
                  <p style={{ margin: "0 0 6px" }}>
                    {passport.verificationLevel}. Fingerprint: <code>{passport.passportHash.slice(0, 16)}...</code>
                  </p>
                  {passport.chainEnabled && (
                    <p style={{ margin: "0 0 6px" }} data-testid="chain-status">
                      {passport.chainStatus === "anchored" && <>Recorded on the blockchain ({passport.chainNetwork}). </>}
                      {passport.chainStatus === "pending" && <>Writing to the blockchain... </>}
                      {passport.chainStatus === "failed" && (
                        <>
                          Couldn't write to the blockchain.{" "}
                          <button className="cb-btn-link" onClick={handleRetryAnchor}>Try again</button>{" "}
                        </>
                      )}
                    </p>
                  )}
                  <Link to={`/verify/${passport.id}`} className="cb-btn-link">Public verification page</Link>
                </div>
              ) : (
                <button className="cb-btn cb-btn-primary" onClick={handleGeneratePassport} disabled={generating}>
                  {generating ? "Generating..." : "Generate passport"}
                </button>
              )}
              {passportError && <div className="cb-error">{passportError}</div>}
              <div style={{ marginTop: 10 }}>
                <Link to="/credit-profile" className="cb-btn">
                  View full Credit Profile
                </Link>
              </div>
            </>
          )}
        </div>
      )}

      {loanError && <div className="cb-error">{loanError}</div>}
      {(myLoans.data ?? []).length > 0 && (
        <div className="cb-card" style={{ marginBottom: 20 }} data-testid="my-loans">
          <strong>Your loan applications</strong>
          <ul style={{ paddingLeft: 18 }}>
            {(myLoans.data ?? []).map((l) => (
              <li key={l.id}>
                {l.lenderName}: {inr(l.amountRequested)} over {l.tenorMonths} months. Status:{" "}
                <strong>
                  {({ applied: "Sent to lender", approved: "Approved by lender", rejected: "Declined by lender", disbursed: "Paid out" } as Record<string, string>)[l.status] ?? l.status}
                </strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="cb-grid-2">
        <div className="cb-card">
          <div style={{ fontSize: "1.8rem", fontWeight: 700 }}>{sharedCount}</div>
          <div style={{ color: "var(--cb-text-dim)" }}>Lenders applied to</div>
          <Link to="/sharing" className="cb-btn" style={{ marginTop: 10, display: "inline-block" }}>
            Manage sharing &amp; access
          </Link>
        </div>
        <div className="cb-card">
          <strong>Top lender offers</strong>
          {offers.length === 0 ? (
            <p style={{ color: "var(--cb-text-dim)" }}>
              {!complete
                ? "Finish verification to see offers."
                : offersState.loading
                ? "Loading offers..."
                : "No matching offers yet."}
            </p>
          ) : (
            <ul style={{ paddingLeft: 18 }}>
              {offers.map((o) => {
                const open = (myLoans.data ?? []).some(
                  (l) => l.lenderId === o.lender.id && ["applied", "approved", "disbursed"].includes(l.status),
                );
                return (
                  <li key={o.lender.id} style={{ marginBottom: 6 }}>
                    <strong>{o.lender.name}</strong> <span className="cb-badge" data-testid="match-pct">{o.matchPercent}% match</span>
                    <br />₹{o.indicativeAmount.toLocaleString("en-IN")} at {o.interestRate}%{" "}
                    {passport ? (
                      <button
                        className="cb-btn"
                        disabled={open || applying === o.lender.id}
                        onClick={() => handleApply(o.lender.id, o.indicativeAmount)}
                      >
                        {open ? "Applied" : applying === o.lender.id ? "Applying..." : "Apply"}
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
          {complete && (matchesState.data ?? []).length > 0 ? (
            <>
              <button className="cb-btn" data-testid="why-toggle" onClick={() => setShowWhy((v) => !v)}>
                {showWhy ? "Hide lender fit" : "See how every lender fits"}
              </button>
              {showWhy ? (
                <div data-testid="why-list" style={{ marginTop: 10 }}>
                  {(matchesState.data ?? []).map((m) => (
                    <details key={m.lender.id} style={{ marginBottom: 6 }}>
                      <summary>
                        {m.lender.name}: {m.matchPercent}% match {m.eligible ? "(eligible)" : "(not eligible)"}
                      </summary>
                      <ul style={{ paddingLeft: 18 }}>
                        {m.reasons.map((r) => (
                          <li key={r.criterion} style={{ color: r.met ? "inherit" : "#b3261e" }}>
                            {r.met ? "✓" : "✗"} {r.criterion}: {r.text}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
