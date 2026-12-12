import { useState } from "react";
import { connectSource, fetchDataSources } from "../../lib/dataSources";
import { errorMessage, useAsync } from "../../lib/useAsync";
import { ErrorNote, LimeButton, StepHead } from "./OnboardingUI";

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
      <StepHead
        label="Step 03 · Data"
        title="Connect your first data source"
        text="We recommend starting with your bank statement. You can connect more now, or do the rest later from Data Sources."
      />
      <ErrorNote message={error} />
      <div className="flex flex-col gap-2.5 mb-5">
        {OPTIONS.map((opt) => {
          const isThisConnecting = connecting === opt.type;
          const isThisConnected = connected.has(opt.type);
          return (
            <button
              key={opt.type}
              type="button"
              onClick={() => handleConnect(opt.type)}
              disabled={connecting !== null || isThisConnected || sources.loading}
              className={`flex items-center justify-between w-full px-4 py-3.5 rounded-xl border text-left transition-colors disabled:cursor-default ${
                isThisConnected ? "bg-ok/10 border-ok/40" : "bg-white border-line hover:border-ink"
              }`}
            >
              <span className="text-sm font-semibold text-ink">{opt.label}</span>
              <span className={`font-mono text-[11px] uppercase tracking-wider ${isThisConnected ? "text-ok font-bold" : "text-muted-strong"}`}>
                {isThisConnecting ? "Connecting..." : isThisConnected ? "Connected" : opt.recommended ? "Recommended" : "Connect"}
              </span>
            </button>
          );
        })}
      </div>
      {anyConnected && <LimeButton onClick={onNext}>Continue</LimeButton>}
    </div>
  );
}
