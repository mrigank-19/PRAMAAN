import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell";
import { getDemoSmeId } from "../lib/demoSme";
import { listSmes, runVerification, summarize } from "../lib/verification";
import { computeProgress } from "../lib/progress";
import { fetchScore, ScoreResult, ScoringServiceError } from "../lib/scoring";
import { matchOffers, Offer } from "../lib/offers";
import { generatePassport, getStoredPassport, Passport } from "../lib/passport";
import { getSharedLenderIds } from "../lib/sharing";

type ScoreState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; result: ScoreResult };

export default function Dashboard() {
  const smeId = getDemoSmeId();
  const sme = listSmes().find((s) => s.id === smeId);
  const progress = computeProgress(smeId);
  const [scoreState, setScoreState] = useState<ScoreState>({ status: "idle" });
  const [passport, setPassport] = useState<Passport | null>(() => getStoredPassport(smeId));
  const sharedCount = getSharedLenderIds(smeId).size;

  useEffect(() => {
    if (!progress.isComplete) return;
    let cancelled = false;
    setScoreState({ status: "loading" });
    fetchScore(smeId)
      .then((result) => {
        if (!cancelled) setScoreState({ status: "ready", result });
      })
      .catch((err) => {
        if (!cancelled) {
          setScoreState({
            status: "error",
            message: err instanceof ScoringServiceError ? err.message : "Couldn't load the score.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [smeId, progress.isComplete]);

  async function handleGeneratePassport() {
    if (scoreState.status !== "ready" || scoreState.result.excluded) return;
    const results = runVerification(smeId);
    const { verified } = summarize(results);
    const p = await generatePassport(smeId, scoreState.result.net_score, verified);
    setPassport(p);
  }

  const offers: Offer[] =
    scoreState.status === "ready" && !scoreState.result.excluded
      ? matchOffers(sme?.industry ?? "", scoreState.result.net_score)
      : [];

  return (
    <AppShell>
      <h1>Dashboard</h1>
      <p style={{ color: "var(--cb-text-dim)" }}>
        Viewing demo data for <strong>{sme?.business_name}</strong>.
      </p>

      {/* Passport card */}
      <div className="cb-card" style={{ marginTop: 16, marginBottom: 20, position: "relative" }}>
        <h2 style={{ marginTop: 0 }}>Digital Business Passport</h2>

        {!progress.isComplete && (
          <>
            <div style={{ filter: "blur(6px)", userSelect: "none", pointerEvents: "none" }}>
              <p>{sme?.business_name}</p>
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

        {progress.isComplete && scoreState.status === "loading" && <p>Loading your passport...</p>}

        {progress.isComplete && scoreState.status === "error" && (
          <div style={{ borderLeft: "3px solid var(--cb-danger)", paddingLeft: 12 }}>
            <strong>Couldn't load the score</strong>
            <p>{scoreState.message}</p>
          </div>
        )}

        {progress.isComplete && scoreState.status === "ready" && scoreState.result.excluded && (
          <div style={{ borderLeft: "3px solid var(--cb-danger)", paddingLeft: 12 }}>
            <strong style={{ color: "var(--cb-danger)" }}>Excluded from scoring</strong>
            <p>{scoreState.result.exclusion_reason}</p>
          </div>
        )}

        {progress.isComplete && scoreState.status === "ready" && !scoreState.result.excluded && (
          <>
            <p style={{ fontSize: "2.2rem", fontWeight: 700, margin: "4px 0" }}>
              {scoreState.result.net_score}
              <span style={{ fontSize: "1rem", color: "var(--cb-text-dim)", fontWeight: 400 }}>
                {" "}
                net score ({scoreState.result.base_score} base {scoreState.result.macro_adjustment >= 0 ? "+" : ""}
                {scoreState.result.macro_adjustment} macro)
              </span>
            </p>
            {passport ? (
              <p style={{ color: "var(--cb-text-dim)" }}>
                {passport.verification_level}. Hash: <code>{passport.passport_hash.slice(0, 16)}...</code>
              </p>
            ) : (
              <button className="cb-btn cb-btn-primary" onClick={handleGeneratePassport}>
                Generate passport
              </button>
            )}
            <div style={{ marginTop: 10 }}>
              <Link to="/credit-profile" className="cb-btn">
                View full Credit Profile
              </Link>
            </div>
          </>
        )}
      </div>

      {/* Lenders + offers */}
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
              {progress.isComplete ? "No matching offers yet." : "Finish verification to see offers."}
            </p>
          ) : (
            <ul style={{ paddingLeft: 18 }}>
              {offers.map((o) => (
                <li key={o.lender.id}>
                  {o.lender.name}: ₹{o.indicativeAmount.toLocaleString("en-IN")} at {o.interestRate}%
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AppShell>
  );
}
