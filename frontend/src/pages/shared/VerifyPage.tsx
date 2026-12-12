import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Verification, verifyPassport } from "../../lib/passport";
import { parseTs } from "../../lib/format";
import { passportNumber } from "../../components/passport/passportFormat";

type Tone = "ok" | "warn" | "bad";

const STATUS: Record<Verification["status"], { label: string; tone: Tone; headline: string }> = {
  VERIFIED_ON_CHAIN: { label: "Verified on blockchain", tone: "ok", headline: "Genuine and unchanged." },
  ANCHORING: { label: "Writing to blockchain", tone: "warn", headline: "Genuine. Recording in progress." },
  INTACT_NOT_ANCHORED: { label: "Intact, not on a blockchain", tone: "warn", headline: "Unchanged since it was issued." },
  TAMPERED: { label: "Tampered, do not trust", tone: "bad", headline: "This record was changed." },
  NOT_FOUND: { label: "Not found", tone: "bad", headline: "We couldn't find this passport." },
};

const TONE_CLS: Record<Tone, { chip: string; ring: string; icon: string }> = {
  ok: { chip: "bg-ok/15 text-ink", ring: "border-ok/40", icon: "bg-ok text-white" },
  warn: { chip: "bg-warn/20 text-ink", ring: "border-warn/40", icon: "bg-warn text-ink" },
  bad: { chip: "bg-bad/15 text-ink", ring: "border-bad/40", icon: "bg-bad text-white" },
};

const band = (n: number) => (n >= 80 ? "Excellent" : n >= 65 ? "Good" : n >= 50 ? "Fair" : "Building");

function Check({ ok, label, detail }: { ok: boolean | null; label: string; detail?: string }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span
        className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
          ok === null ? "bg-section text-muted" : ok ? "bg-ok text-white" : "bg-bad text-white"
        }`}
        aria-hidden="true"
      >
        {ok === null ? "–" : ok ? "✓" : "✕"}
      </span>
      <span className="text-sm">
        <span className="font-semibold text-ink">{label}</span>
        {detail && <span className="block text-xs text-muted-strong mt-0.5">{detail}</span>}
      </span>
    </li>
  );
}

/** Public tamper check: anyone can confirm a passport is genuine and unedited, without signing in. */
export default function VerifyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(id ?? "");
  const [result, setResult] = useState<Verification | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = "#161616";
    document.title = "Check a passport · PRAMAAN";
    return () => {
      document.body.style.background = prev;
    };
  }, []);

  useEffect(() => {
    setResult(null);
    setError("");
    setInput(id ?? "");
    if (!id) return;
    let live = true;
    setLoading(true);
    verifyPassport(id)
      .then((r) => live && setResult(r))
      .catch((e) => live && setError(e instanceof Error ? e.message : "Could not check this passport."))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [id]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = input.trim();
    if (!v) {
      setError("Paste a passport ID first.");
      return;
    }
    const fromLink = v.match(/verify\/([0-9a-f-]{36})/i);
    navigate(`/verify/${fromLink ? fromLink[1] : v}`);
  }

  const st = result ? STATUS[result.status] : null;
  const tone = st ? TONE_CLS[st.tone] : null;
  const chain = result?.chain;
  const issued = parseTs(result?.issuedAt ?? null);

  return (
    <div className="pm-root min-h-screen bg-canvas px-3 sm:px-8 py-6 font-sans">
      <header className="max-w-[1000px] mx-auto flex items-center justify-between mb-5">
        <Link to="/" className="flex items-center gap-2.5 text-white font-display font-extrabold text-lg">
          <span className="w-8 h-8 rounded-lg bg-lime text-ink flex items-center justify-center" aria-hidden="true">
            →
          </span>
          PRAMAAN
        </Link>
        <span className="font-mono text-[11px] tracking-widest text-white/50">PASSPORT CHECK</span>
      </header>

      <main className="max-w-[1000px] mx-auto bg-section text-ink rounded-[28px] p-5 sm:p-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <h1 className="font-display text-3xl sm:text-[40px] font-extrabold tracking-tight leading-tight">Check a passport.</h1>
          <p className="text-sm text-muted-strong md:text-right max-w-sm">
            Confirm a Digital Business Passport is genuine and hasn't been edited. No sign-in needed.
          </p>
        </div>

        <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2.5 mb-6" data-testid="verify-form">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Paste the passport ID or the link from its QR code"
            aria-label="Passport ID"
            className="flex-1 px-4 py-3 rounded-xl bg-white border border-line text-sm font-mono focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10"
          />
          <button type="submit" className="px-6 py-3 rounded-xl bg-lime text-ink text-sm font-bold border border-ink/10 hover:bg-lime-strong">
            Verify
          </button>
        </form>

        {loading && <div className="h-48 rounded-3xl bg-white border border-line animate-pulse" aria-label="Checking" />}
        {error && (
          <div role="alert" className="px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm" data-testid="verify-error">
            {error}
          </div>
        )}

        {result && st && tone && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <section className={`lg:col-span-7 bg-white rounded-3xl border-2 ${tone.ring} p-5 sm:p-7`} data-testid="verify-result">
              <div className="flex items-center gap-3 mb-4">
                <span className={`w-9 h-9 rounded-full flex items-center justify-center text-lg font-bold ${tone.icon}`} aria-hidden="true">
                  {st.tone === "ok" ? "✓" : st.tone === "warn" ? "!" : "✕"}
                </span>
                <span className={`font-mono text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md ${tone.chip}`} data-testid="verify-status">
                  {st.label}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mb-1">{st.headline}</h2>
              <p className="text-sm text-muted-strong mb-5">{result.message}</p>

              {result.found && (
                <>
                  <div className="rounded-2xl bg-card-soft border border-line p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 mb-2">
                    <div>
                      <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-1">
                        {passportNumber(result.passportId)}
                        {issued ? ` · ISSUED ${issued.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }).toUpperCase()}` : ""}
                      </span>
                      <span className="block font-display text-xl font-bold" data-testid="verify-business">
                        {result.businessName}
                      </span>
                      {result.verificationLevel && <span className="block text-xs text-muted-strong mt-0.5">{result.verificationLevel}</span>}
                    </div>
                    {result.netScore != null && (
                      <div className="rounded-xl bg-[#123524] text-lime px-4 py-2 text-right">
                        <span className="font-display text-3xl font-extrabold tabular-nums" data-testid="verify-score">
                          {Math.round(result.netScore)}
                        </span>
                        <span className="text-xs text-lime/70"> / 100</span>
                        <span className="block font-mono text-[9px] tracking-widest text-lime/80">{band(result.netScore).toUpperCase()} BAND</span>
                      </div>
                    )}
                  </div>
                  <ul className="divide-y divide-line">
                    <Check ok={!!result.recordIntact} label="Record matches its fingerprint" detail={result.recordIntact ? "Nothing in the passport changed after it was issued." : "The stored record no longer matches the fingerprint taken at issue."} />
                    {chain?.enabled ? (
                      <Check
                        ok={chain.matchesChain}
                        label={`Fingerprint on ${chain.network}`}
                        detail={
                          chain.matchesChain === null
                            ? chain.error ?? "Not recorded on the blockchain yet."
                            : chain.matchesChain
                              ? "The copy on the blockchain matches."
                              : "The blockchain copy doesn't match this record."
                        }
                      />
                    ) : (
                      <Check ok={null} label="Blockchain record" detail="Blockchain recording isn't switched on in this environment." />
                    )}
                  </ul>
                  {chain?.explorerUrl && (
                    <a href={chain.explorerUrl} target="_blank" rel="noreferrer" className="inline-block mt-3 text-sm font-semibold underline">
                      View the transaction →
                    </a>
                  )}
                </>
              )}
            </section>

            <aside className="lg:col-span-5 space-y-6">
              {result.found && result.fingerprint && (
                <section className="bg-ink-dark text-white rounded-3xl p-5 sm:p-6">
                  <span className="block font-mono text-[11px] tracking-widest text-white/50 mb-2">FINGERPRINT (SHA-256)</span>
                  <code className="block font-mono text-[11px] leading-relaxed text-lime break-all" data-testid="verify-fingerprint">
                    {result.fingerprint}
                  </code>
                  <button
                    type="button"
                    className="mt-3 text-xs font-semibold text-white/70 hover:text-white"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(result.fingerprint ?? "");
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      } catch {
                        /* clipboard blocked: the value is visible to copy by hand */
                      }
                    }}
                  >
                    {copied ? "Copied" : "Copy fingerprint"}
                  </button>
                </section>
              )}
              <section className="bg-white rounded-3xl border border-line p-5 sm:p-6">
                <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-3">HOW THIS CHECK WORKS</span>
                <ol className="space-y-3 text-sm">
                  {[
                    "When a passport is issued, we take a fingerprint of its contents.",
                    "Only that fingerprint goes on the blockchain. Never the business's data.",
                    "Here we take the fingerprint again and compare. Any edit changes it.",
                  ].map((t, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="font-mono text-[11px] text-muted mt-0.5">0{i + 1}</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </aside>
          </div>
        )}

        {!id && !result && !error && (
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              ["01", "Find the ID", "It's in the QR code on the passport, or in the link the business sent you."],
              ["02", "Paste and verify", "We re-check the record against the fingerprint taken when it was issued."],
              ["03", "Read the result", "Green means genuine and unchanged. Red means don't trust it."],
            ].map(([n, t, d]) => (
              <div key={n} className="bg-white rounded-2xl border border-line p-5">
                <span className="block font-mono text-[11px] text-muted mb-2">{n}</span>
                <span className="block font-semibold mb-1">{t}</span>
                <span className="block text-xs text-muted-strong">{d}</span>
              </div>
            ))}
          </div>
        )}
      </main>
      <footer className="text-center text-[11px] text-white/40 mt-5">PRAMAAN · All names and figures are illustrative synthetic data for demonstration.</footer>
    </div>
  );
}
