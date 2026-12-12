import { ReactNode, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import Shell from "./Shell";
import PassportCard from "../../components/passport/PassportCard";
import PassportWallet from "../../components/passport/PassportWallet";
import { CARD_W } from "../../components/passport/PassportCard";
import { passportNumber } from "../../components/passport/passportFormat";
import { fetchIdentityPhotoCached, fetchPassportCard, peekPassportCard, PassportCard as CardData } from "../../lib/passportCard";
import { generatePassport, retryAnchor } from "../../lib/passport";
import { refreshShellInfo } from "../../lib/session";
import { errorMessage } from "../../lib/useAsync";

function Stat({ label, value, testId }: { label: string; value: string; testId?: string }) {
  return (
    <div className="px-4 py-3">
      <span className="block text-[11px] text-muted mb-1">{label}</span>
      <span className="block text-base font-semibold text-ink" data-testid={testId}>
        {value}
      </span>
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  to,
  href,
  variant = "dark",
  disabled,
  testId,
}: {
  children: ReactNode;
  onClick?: () => void;
  to?: string;
  href?: string;
  variant?: "dark" | "outline" | "lime";
  disabled?: boolean;
  testId?: string;
}) {
  const cls = `w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
    variant === "dark"
      ? "bg-ink text-white hover:bg-black"
      : variant === "lime"
        ? "bg-lime text-ink hover:bg-lime-strong border border-ink/10"
        : "bg-white border border-line text-ink hover:border-ink"
  } ${disabled ? "opacity-50 pointer-events-none" : ""}`;
  if (to) return <Link to={to} className={cls} data-testid={testId}>{children}</Link>;
  if (href)
    return (
      <a href={href} target="_blank" rel="noreferrer" className={cls} data-testid={testId}>
        {children}
      </a>
    );
  return (
    <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={onClick} disabled={disabled} className={cls} data-testid={testId}>
      {children}
    </motion.button>
  );
}

const SHARED_FIELDS = [
  "Identity & GSTIN (DigiLocker verified)",
  "Cash-flow summary (bank verified)",
  "Tax filing status (GSTN verified)",
  "Operating location & entity size",
  "Score and band",
];

function LoadingCard() {
  return (
    <div
      className="relative rounded-[18px] overflow-hidden border border-white/40 bg-white/40 backdrop-blur-xl"
      style={{ width: CARD_W, height: 620 }}
      data-testid="passport-loading"
      aria-label="Loading your passport"
    >
      <div className="absolute inset-0 pm-shimmer" />
      <div className="p-5 space-y-3">
        <div className="h-4 w-48 rounded bg-white/70" />
        <div className="h-16 w-32 rounded-lg bg-white/70" />
        <div className="flex gap-3">
          <div className="w-[124px] h-[150px] rounded-md bg-white/70" />
          <div className="flex-1 space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-3 rounded bg-white/70" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PassportPage() {
  const [initial] = useState(peekPassportCard);
  const [card, setCard] = useState<CardData | null>(initial?.card ?? null);
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState<string | null>(initial?.photo ?? null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  // `force` skips the cache: used after something changed the passport or while it is being written to the chain.
  const load = useCallback(async (force = false) => {
    try {
      setCard(await fetchPassportCard(force));
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Simulated DigiLocker photo: kept in memory only (with the cached card), dropped on logout.
  const verified = card?.holder.identityVerified ?? false;
  useEffect(() => {
    if (!verified) return;
    let live = true;
    fetchIdentityPhotoCached().then((u) => live && setPhoto(u));
    return () => {
      live = false;
    };
  }, [verified, card]);

  // While the fingerprint is being written to Base Sepolia, check back a few times.
  const chainStatus = card?.passport?.chainStatus;
  useEffect(() => {
    if (chainStatus !== "pending") return;
    let tries = 0;
    const t = window.setInterval(() => {
      tries += 1;
      load(true);
      if (tries >= 10) window.clearInterval(t);
    }, 4000);
    return () => window.clearInterval(t);
  }, [chainStatus, load]);

  async function issue() {
    setBusy(true);
    setActionError("");
    try {
      await generatePassport();
      refreshShellInfo();
      await load(true);
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function retry() {
    setBusy(true);
    setActionError("");
    try {
      await retryAnchor();
      await load(true);
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const p = card?.passport ?? null;
  const complete = card?.progress.isComplete ?? false;
  const excluded = card?.score.excluded ?? false;
  const status = !card ? "…" : excluded ? "On hold" : !complete ? "In progress" : p ? "Active" : "Ready to issue";
  const label = p ? `${passportNumber(p.id)} DOSSIER` : "PR-DRAFT DOSSIER";

  const overlay =
    card && !complete ? (
      <div className="absolute inset-0 rounded-[18px] flex items-center justify-center p-8" data-testid="passport-locked">
        <div className="w-full rounded-2xl bg-white/70 backdrop-blur-xl border border-white/80 p-6 text-center shadow-xl">
          <span className="block font-mono text-[11px] tracking-widest text-muted-strong mb-2">VERIFICATION</span>
          <span className="block font-display text-4xl font-extrabold text-ink mb-3" data-testid="locked-progress">
            {card.progress.completed}/{card.progress.total}
          </span>
          <div className="h-2 rounded-full bg-line overflow-hidden mb-3" role="progressbar" aria-valuenow={card.progress.completed} aria-valuemin={0} aria-valuemax={card.progress.total}>
            <motion.div
              className="h-full bg-ink rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${(card.progress.completed / card.progress.total) * 100}%` }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <p className="text-sm text-muted-strong mb-4">Finish verifying your records to unlock your passport.</p>
          <Link to="/connect-data" className="inline-flex px-5 py-2.5 rounded-xl bg-lime text-ink text-sm font-bold border border-ink/10 hover:bg-lime-strong">
            Finish verification →
          </Link>
        </div>
      </div>
    ) : undefined;

  return (
    <Shell step={1} title="Digital Business Passport." subtitle="Self-owned verified credit dossier · DigiLocker verified.">
      {error && (
        <div role="alert" className="mb-6 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm">
          {error}{" "}
          <button type="button" className="underline font-semibold" onClick={() => load(true)}>
            Try again
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <div className="xl:col-span-7">
          <PassportWallet label={label} overlay={overlay} printable={Boolean(p)}>
            {card ? (
              <div style={!complete ? { filter: "blur(7px)", userSelect: "none", pointerEvents: "none" } : undefined} aria-hidden={!complete}>
                <PassportCard card={card} photoUrl={photo} />
              </div>
            ) : (
              <LoadingCard />
            )}
          </PassportWallet>
        </div>

        <aside className="xl:col-span-5 bg-white rounded-3xl border border-line p-6 sm:p-7" data-testid="passport-hub">
          <span className="inline-block font-mono text-[10px] tracking-wider px-2 py-1 rounded-md border border-line text-muted-strong mb-3">
            DIGITAL BUSINESS PASSPORT
          </span>
          <h2 className="font-display text-xl font-bold mb-5">Credential Status &amp; Verification Hub</h2>

          <div className="grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-card-soft mb-6">
            <Stat label="Status" value={status} testId="hub-status" />
            <Stat label="Band" value={card ? (card.score.band && !excluded && complete ? card.score.band : "—") : "…"} testId="hub-band" />
            <Stat label="DigiLocker" value={card ? (card.holder.identityVerified ? "Certified" : "Pending") : "…"} />
          </div>

          {excluded && (
            <p className="mb-5 px-4 py-3 rounded-xl bg-warn/10 border border-warn/30 text-sm">
              Your score is on hold while our team reviews your records. We'll update it once the review is done.
            </p>
          )}
          {actionError && (
            <p role="alert" className="mb-4 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm">
              {actionError}
            </p>
          )}

          <span className="block text-sm font-semibold mb-3">Quick actions</span>
          <div className="space-y-2.5 mb-6">
            {card && complete && !excluded && !p && (
              <ActionButton variant="lime" onClick={issue} disabled={busy} testId="issue-passport">
                {busy ? "Issuing…" : "Issue my passport"}
              </ActionButton>
            )}
            {card && !complete && (
              <ActionButton variant="lime" to="/connect-data">
                Finish verification ({card.progress.completed}/{card.progress.total})
              </ActionButton>
            )}
            <ActionButton to="/sharing" disabled={!p} testId="share-passport">
              Share passport with lenders
            </ActionButton>
            <ActionButton variant="outline" onClick={() => window.print()} disabled={!p} testId="download-passport">
              Download passport (PDF)
            </ActionButton>
            {p && (
              <div className="text-center pt-1">
                {p.chainStatus === "anchored" && p.chainExplorerUrl ? (
                  <a href={p.chainExplorerUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-ink underline underline-offset-4" data-testid="chain-link">
                    ↗ View on-chain record (Base Sepolia)
                  </a>
                ) : (
                  <Link to={`/verify/${p.id}`} className="text-sm font-medium text-ink underline underline-offset-4" data-testid="chain-link">
                    ↗ Check this passport publicly
                  </Link>
                )}
                {p.chainStatus === "pending" && <span className="block text-xs text-muted mt-1">Writing the fingerprint to Base Sepolia…</span>}
                {p.chainStatus === "failed" && (
                  <button type="button" onClick={retry} disabled={busy} className="block mx-auto mt-1 text-xs font-semibold text-ink underline">
                    Blockchain write failed. Try again
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-line pt-5">
            <span className="block text-sm font-semibold mb-1">What lenders see</span>
            <p className="text-xs text-muted mb-3">When you share or apply, lenders receive these verified details:</p>
            <ul className="space-y-2">
              {SHARED_FIELDS.map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-sm">
                  <span className="w-4 h-4 rounded bg-ink text-white text-[10px] flex items-center justify-center shrink-0" aria-hidden="true">
                    ✓
                  </span>
                  {f}
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted mt-4 pt-4 border-t border-line">Raw bank statements are never shared.</p>
          </div>
        </aside>
      </div>
    </Shell>
  );
}
