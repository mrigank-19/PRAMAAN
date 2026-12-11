import { useState } from "react";
import AppShell from "../components/AppShell";
import { getDemoSmeId } from "../lib/demoSme";
import { listSmes } from "../lib/verification";
import lendersData from "../data/lenders.json";
import { Lender } from "../lib/offers";
import { getSharedLenderIds, revokeLender, shareWithLender } from "../lib/sharing";
import { getStoredPassport } from "../lib/passport";

const LENDERS = lendersData as Lender[];

export default function SharingAccess() {
  const smeId = getDemoSmeId();
  const sme = listSmes().find((s) => s.id === smeId);
  const passport = getStoredPassport(smeId);
  const [sharedIds, setSharedIds] = useState(() => getSharedLenderIds(smeId));

  function toggle(lenderId: string) {
    if (sharedIds.has(lenderId)) {
      revokeLender(smeId, lenderId);
    } else {
      shareWithLender(smeId, lenderId);
    }
    setSharedIds(getSharedLenderIds(smeId));
  }

  return (
    <AppShell>
      <h1>Sharing &amp; Access</h1>
      <p style={{ color: "var(--cb-text-dim)" }}>
        Control which lenders can see <strong>{sme?.business_name}</strong>'s passport. You can
        revoke access at any time.
      </p>

      {!passport && (
        <div className="cb-card" style={{ marginBottom: 16 }}>
          No passport generated yet. Go to the Dashboard and generate one first.
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {LENDERS.map((lender) => {
          const isShared = sharedIds.has(lender.id);
          return (
            <div
              key={lender.id}
              className="cb-card"
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
            >
              <div>
                <strong>{lender.name}</strong>
                <div style={{ color: "var(--cb-text-dim)", fontSize: "0.85rem" }}>
                  {lender.lender_type === "bank" ? "Bank" : "NBFC"}
                  {lender.industry_preference ? ` · prefers ${lender.industry_preference}` : ""}
                </div>
              </div>
              <button
                className="cb-btn"
                style={isShared ? { borderColor: "#ef5b5b", color: "#ef5b5b" } : undefined}
                onClick={() => toggle(lender.id)}
                disabled={!passport}
              >
                {isShared ? "Revoke access" : "Share passport"}
              </button>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
