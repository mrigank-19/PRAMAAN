import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Verification, verifyPassport } from "../lib/passport";

const TONE: Record<Verification["status"], { label: string; color: string }> = {
  VERIFIED_ON_CHAIN: { label: "Verified on blockchain", color: "#1a7f4b" },
  ANCHORING: { label: "Writing to blockchain", color: "#9a6b00" },
  INTACT_NOT_ANCHORED: { label: "Intact, not on a blockchain", color: "#9a6b00" },
  TAMPERED: { label: "Tampered, do not trust", color: "#b3261e" },
  NOT_FOUND: { label: "Not found", color: "#b3261e" },
};

export default function VerifyPassport() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(id ?? "");
  const [result, setResult] = useState<Verification | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setResult(null);
    setError("");
    if (!id) return;
    setLoading(true);
    verifyPassport(id)
      .then(setResult)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not verify this passport"))
      .finally(() => setLoading(false));
  }, [id]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (input.trim()) navigate(`/verify/${input.trim()}`);
  }

  const tone = result ? TONE[result.status] : null;
  const chain = result?.chain;

  return (
    <div className="cb-container" style={{ maxWidth: 720, paddingTop: 40, paddingBottom: 60 }}>
      <Link to="/" className="cb-logo">CredBridge</Link>
      <h1 style={{ marginTop: 24 }}>Verify a passport</h1>
      <p style={{ color: "var(--cb-text-dim)" }}>
        Check that a Digital Business Passport is genuine and unedited. No sign-in needed.
      </p>

      <form onSubmit={handleSubmit} style={{ display: "flex", gap: 8, margin: "16px 0" }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Passport ID"
          aria-label="Passport ID"
          style={{ flex: 1, padding: "10px 12px" }}
        />
        <button className="cb-btn cb-btn-primary" type="submit">Verify</button>
      </form>

      {loading && <p>Checking...</p>}
      {error && <div className="cb-error">{error}</div>}

      {result && tone && (
        <div className="cb-card" style={{ borderColor: tone.color }}>
          <p style={{ color: tone.color, fontWeight: 700, fontSize: "1.2rem", margin: 0 }} data-testid="verify-status">
            {tone.label}
          </p>
          <p style={{ marginTop: 6 }}>{result.message}</p>

          {result.found && (
            <>
              <hr style={{ border: 0, borderTop: "1px solid var(--cb-border)", margin: "16px 0" }} />
              <p><strong>{result.businessName}</strong></p>
              <p>Net score: <strong>{result.netScore}</strong></p>
              <p>{result.verificationLevel}</p>
              <p style={{ color: "var(--cb-text-dim)" }}>Issued {result.issuedAt}</p>
              <p style={{ wordBreak: "break-all" }}>
                Fingerprint: <code>{result.fingerprint}</code>
              </p>
              <ul style={{ paddingLeft: 18 }}>
                <li>Record matches its fingerprint: {result.recordIntact ? "yes" : "NO"}</li>
                {chain?.enabled ? (
                  <>
                    <li>Network: {chain.network}</li>
                    <li>
                      Matches the blockchain:{" "}
                      {chain.matchesChain === null ? "not checked" : chain.matchesChain ? "yes" : "NO"}
                    </li>
                    {chain.explorerUrl && (
                      <li>
                        <a href={chain.explorerUrl} target="_blank" rel="noreferrer">View the transaction</a>
                      </li>
                    )}
                    {chain.error && <li>{chain.error}</li>}
                  </>
                ) : (
                  <li>Blockchain anchoring is not switched on in this environment.</li>
                )}
              </ul>
              <p style={{ color: "var(--cb-text-dim)", fontSize: "0.85rem" }}>
                Only a fingerprint is stored on the blockchain, never the business's data.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
