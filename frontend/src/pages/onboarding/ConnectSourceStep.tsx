import { useState } from "react";
import { connectSource, fetchDataSources } from "../../lib/dataSources";
import { errorMessage, useAsync } from "../../lib/useAsync";

const OPTIONS: { type: string; label: string; recommended?: boolean }[] = [
  { type: "bank", label: "Bank statement", recommended: true },
  { type: "gst", label: "GST filings" },
  { type: "invoices", label: "Invoices" },
];

export default function ConnectSourceStep({ onNext }: { onNext: () => void }) {
  const sources = useAsync(fetchDataSources, []);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [justConnected, setJustConnected] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");

  const connected = new Set([
    ...(sources.data ?? []).filter((s) => s.status === "connected").map((s) => s.sourceType),
    ...justConnected,
  ]);

  async function handleConnect(type: string) {
    setConnecting(type);
    setError("");
    try {
      // Stands in for Account Aggregator (bank), a GST service provider, or an
      // accounting-software export; the backend's synthetic connector supplies the records.
      await connectSource(type);
      setJustConnected((prev) => new Set(prev).add(type));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setConnecting(null);
    }
  }

  const anyConnected = OPTIONS.some((o) => connected.has(o.type));

  return (
    <div>
      <h2>Connect your first data source</h2>
      <p className="cb-subtitle">
        We recommend starting with your bank statement. You can connect more now, or do the
        rest later from Connect Data.
      </p>
      {error && <div className="cb-error">{error}</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: anyConnected ? 20 : 0 }}>
        {OPTIONS.map((opt) => {
          const isThisConnecting = connecting === opt.type;
          const isThisConnected = connected.has(opt.type);
          return (
            <button
              key={opt.type}
              className="cb-btn"
              style={{ display: "flex", justifyContent: "space-between", width: "100%" }}
              onClick={() => handleConnect(opt.type)}
              disabled={connecting !== null || isThisConnected || sources.loading}
            >
              <span>{opt.label}</span>
              <span style={{ color: isThisConnected ? "#6fcf97" : "var(--cb-text-dim)" }}>
                {isThisConnecting
                  ? "Connecting..."
                  : isThisConnected
                  ? "Connected"
                  : opt.recommended
                  ? "Recommended"
                  : "Connect"}
              </span>
            </button>
          );
        })}
      </div>
      {anyConnected && (
        <button className="cb-btn cb-btn-primary" style={{ width: "100%" }} onClick={onNext}>
          Continue
        </button>
      )}
    </div>
  );
}
