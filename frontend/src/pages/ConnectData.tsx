import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import { connectSource, fetchDataSources } from "../lib/dataSources";
import { errorMessage, useAsync } from "../lib/useAsync";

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
  const loaded = useAsync(fetchDataSources, []);
  const [sources, setSources] = useState<typeof loaded.data>(null);
  const [connectingType, setConnectingType] = useState<string | null>(null);
  const [error, setError] = useState("");

  const list = sources ?? loaded.data ?? [];

  async function handleConnect(sourceType: string) {
    setConnectingType(sourceType);
    setError("");
    try {
      setSources(await connectSource(sourceType));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setConnectingType(null);
    }
  }

  const connectedCount = list.filter((s) => s.status === "connected").length;

  return (
    <AppShell>
      <h1>Connect Data</h1>
      <p style={{ color: "var(--cb-text-dim)" }}>
        Records come from a synthetic connector in this build; a real Account Aggregator or GST
        connector replaces it later.
      </p>
      {loaded.loading && <p>Loading...</p>}
      {(loaded.error || error) && <div className="cb-error">{loaded.error ?? error}</div>}
      {!loaded.loading && (
        <p style={{ color: "var(--cb-text-dim)" }}>
          {connectedCount} of {list.length} sources connected.
        </p>
      )}

      <div className="cb-grid-2" style={{ marginTop: 20 }}>
        {list.map((s) => (
          <div key={s.sourceType} className="cb-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>{SOURCE_LABELS[s.sourceType] ?? s.sourceType}</strong>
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
                {connectingType === s.sourceType ? "Connecting..." : STATUS_LABELS[s.status]}
              </span>
            </div>
            {s.status !== "connected" && (
              <button
                className="cb-btn"
                style={{ marginTop: 12 }}
                onClick={() => handleConnect(s.sourceType)}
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
