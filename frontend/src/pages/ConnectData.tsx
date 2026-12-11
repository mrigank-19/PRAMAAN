import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import { getDemoSmeId } from "../lib/demoSme";
import { connectSource, getEffectiveDataSources } from "../lib/connectData";
import { listSmes } from "../lib/verification";

const SOURCE_LABELS: Record<string, string> = {
  bank: "Bank statements",
  gst: "GST filings",
  invoices: "Invoices",
  shipping: "Shipping records",
  utility: "Utility bills",
  marketplace: "Marketplace data",
};

const STATUS_LABELS: Record<string, string> = {
  connected: "Connected",
  pending: "Pending",
  not_connected: "Not connected",
};

export default function ConnectData() {
  const navigate = useNavigate();
  const smeId = getDemoSmeId();
  const sme = listSmes().find((s) => s.id === smeId);
  const [sources, setSources] = useState(() => getEffectiveDataSources(smeId));
  const [connectingType, setConnectingType] = useState<string | null>(null);

  function handleConnect(sourceType: string) {
    setConnectingType(sourceType);
    setTimeout(() => {
      connectSource(smeId, sourceType);
      setSources(getEffectiveDataSources(smeId));
      setConnectingType(null);
    }, 500);
  }

  const connectedCount = sources.filter((s) => s.status === "connected").length;

  return (
    <AppShell>
      <h1>Connect Data</h1>
      <p style={{ color: "var(--cb-text-dim)" }}>
        Viewing demo data for <strong>{sme?.business_name}</strong>. All data is synthetic.
      </p>
      <p style={{ color: "var(--cb-text-dim)" }}>{connectedCount} of {sources.length} sources connected.</p>

      <div className="cb-grid-2" style={{ marginTop: 20 }}>
        {sources.map((s) => (
          <div key={s.source_type} className="cb-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>{SOURCE_LABELS[s.source_type] ?? s.source_type}</strong>
              <span
                style={{
                  color:
                    s.status === "connected"
                      ? "#6fcf97"
                      : s.status === "pending"
                      ? "#f2c94c"
                      : "var(--cb-text-dim)",
                  fontSize: "0.85rem",
                }}
              >
                {connectingType === s.source_type ? "Connecting..." : STATUS_LABELS[s.status]}
              </span>
            </div>
            {s.status !== "connected" && (
              <button
                className="cb-btn"
                style={{ marginTop: 12 }}
                onClick={() => handleConnect(s.source_type)}
                disabled={connectingType !== null}
              >
                Connect
              </button>
            )}
          </div>
        ))}
      </div>

      <div style={{ marginTop: 28 }}>
        <button className="cb-btn cb-btn-primary" onClick={() => navigate("/verification")}>
          Go to Verification Centre
        </button>
      </div>
    </AppShell>
  );
}
