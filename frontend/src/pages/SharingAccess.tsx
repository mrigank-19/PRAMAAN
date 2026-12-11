import { useState } from "react";
import AppShell from "../components/AppShell";
import { fetchPassport } from "../lib/passport";
import { fetchSharing, revokeLender, shareWithLender } from "../lib/sharing";
import { errorMessage, useAsync } from "../lib/useAsync";

export default function SharingAccess() {
  const loaded = useAsync(fetchSharing, []);
  const passportState = useAsync(fetchPassport, []);
  const [updated, setUpdated] = useState<typeof loaded.data>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const lenders = updated ?? loaded.data ?? [];
  const hasPassport = passportState.data !== null && passportState.data !== undefined;

  async function toggle(id: string, shared: boolean) {
    setBusyId(id);
    setError("");
    try {
      setUpdated(shared ? await revokeLender(id) : await shareWithLender(id));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppShell>
      <h1>Sharing &amp; Access</h1>
      <p style={{ color: "var(--cb-text-dim)" }}>
        Control which lenders can see your passport. You can revoke access at any time.
      </p>

      {(loaded.error || error) && <div className="cb-error">{loaded.error ?? error}</div>}
      {!passportState.loading && !hasPassport && (
        <div className="cb-card" style={{ marginBottom: 16 }}>
          No passport generated yet. Go to the Dashboard and generate one first.
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {lenders.map((lender) => (
          <div
            key={lender.id}
            className="cb-card"
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
          >
            <div>
              <strong>{lender.name}</strong>
              <div style={{ color: "var(--cb-text-dim)", fontSize: "0.85rem" }}>
                {lender.lenderType === "bank" ? "Bank" : "NBFC"}
                {lender.industryPreference ? ` · prefers ${lender.industryPreference}` : ""}
              </div>
            </div>
            <button
              className="cb-btn"
              style={lender.shared ? { borderColor: "#ef5b5b", color: "#ef5b5b" } : undefined}
              onClick={() => toggle(lender.id, lender.shared)}
              disabled={!hasPassport || busyId !== null}
            >
              {lender.shared ? "Revoke access" : "Share passport"}
            </button>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
