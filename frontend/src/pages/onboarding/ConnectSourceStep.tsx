import { useState } from "react";
import { connectFirstDataSource, FirstDataSource } from "../../lib/business";

const OPTIONS: { type: FirstDataSource["sourceType"]; label: string; recommended?: boolean }[] = [
  { type: "bank", label: "Bank statement", recommended: true },
  { type: "gst", label: "GST filings" },
  { type: "invoices", label: "Invoices" },
];

export default function ConnectSourceStep({ onNext }: { onNext: () => void }) {
  const [connecting, setConnecting] = useState<string | null>(null);
  const [connected, setConnected] = useState<Set<string>>(new Set());

  function handleConnect(type: FirstDataSource["sourceType"]) {
    setConnecting(type);
    // Simulated connector call. A real one goes through Account Aggregator
    // (bank), a GST service provider, or the SME's accounting software export.
    setTimeout(() => {
      connectFirstDataSource(type);
      setConnecting(null);
      setConnected((prev) => new Set(prev).add(type));
      // Stays on this screen — only one source is required to move on, but
      // every option is still clickable so connecting more than one works too.
    }, 600);
  }

  const anyConnected = connected.size > 0;

  return (
    <div>
      <h2>Connect your first data source</h2>
      <p className="cb-subtitle">
        We recommend starting with your bank statement. You can connect more now, or do the
        rest later from Connect Data.
      </p>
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
              disabled={connecting !== null || isThisConnected}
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
