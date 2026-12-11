import { useState } from "react";
import { connectFirstDataSource, FirstDataSource } from "../../lib/business";

const OPTIONS: { type: FirstDataSource["sourceType"]; label: string; recommended?: boolean }[] = [
  { type: "bank", label: "Bank statement", recommended: true },
  { type: "gst", label: "GST filings" },
  { type: "invoices", label: "Invoices" },
];

export default function ConnectSourceStep({ onNext }: { onNext: () => void }) {
  const [connecting, setConnecting] = useState<string | null>(null);

  function handleConnect(type: FirstDataSource["sourceType"]) {
    setConnecting(type);
    // Simulated connector call. A real one goes through Account Aggregator
    // (bank), a GST service provider, or the SME's accounting software export.
    setTimeout(() => {
      connectFirstDataSource(type);
      setConnecting(null);
      onNext();
    }, 600);
  }

  return (
    <div>
      <h2>Connect your first data source</h2>
      <p className="cb-subtitle">
        We recommend starting with your bank statement. You can connect the rest later from
        Connect Data.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {OPTIONS.map((opt) => (
          <button
            key={opt.type}
            className="cb-btn"
            style={{ display: "flex", justifyContent: "space-between", width: "100%" }}
            onClick={() => handleConnect(opt.type)}
            disabled={connecting !== null}
          >
            <span>{opt.label}</span>
            <span style={{ color: "var(--cb-text-dim)" }}>
              {connecting === opt.type ? "Connecting..." : opt.recommended ? "Recommended" : "Connect"}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
