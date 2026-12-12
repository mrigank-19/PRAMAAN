import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import PassportCard, { CARD_W } from "./PassportCard";
import PassportWallet from "./PassportWallet";
import { passportNumber } from "./passportFormat";
import { fetchIdentityPhotoCached, fetchPassportCard, peekPassportCard, PassportCard as CardData } from "../../lib/passportCard";
import { errorMessage } from "../../lib/useAsync";

/**
 * Loads the owner's passport and the simulated DigiLocker photo. Both come from a short-lived in-memory
 * cache, so moving between tabs doesn't fetch again. `ready` is true only when the real data is here.
 */
export function usePassportCard() {
  const [initial] = useState(peekPassportCard);
  const [card, setCard] = useState<CardData | null>(initial?.card ?? null);
  const [photo, setPhoto] = useState<string | null>(initial?.photo ?? null);
  const [photoDone, setPhotoDone] = useState(initial?.photoDone ?? false);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    setError("");
    fetchPassportCard()
      .then((c) => live && setCard(c))
      .catch((e) => live && setError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [tick]);

  const verified = card?.holder.identityVerified;
  useEffect(() => {
    if (!card) return;
    if (!verified) {
      setPhoto(null);
      setPhotoDone(true);
      return;
    }
    let live = true;
    fetchIdentityPhotoCached().then((u) => {
      if (!live) return;
      setPhoto(u);
      setPhotoDone(true);
    });
    return () => {
      live = false;
    };
  }, [card, verified]);

  const retry = useCallback(() => setTick((t) => t + 1), []);
  // Ready = the card AND its photo have settled. A failed load is never "ready".
  const ready = card !== null && photoDone && !error;
  return { card, photo, error, ready, retry };
}

/** The frosted-glass placeholder: shown only while real data is genuinely still loading (or failed). */
function GlassCard({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div
      className="rounded-[18px] bg-white/40 backdrop-blur-xl border border-white/40 relative overflow-hidden"
      style={{ width: CARD_W, height: 620 }}
      data-testid={error ? "passport-error" : "passport-loading"}
      role={error ? "alert" : undefined}
      aria-label={error ? undefined : "Loading your passport"}
    >
      {!error && <div className="absolute inset-0 pm-shimmer" />}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center">
          <span className="text-sm text-ink font-semibold">Couldn't load your passport</span>
          <span className="text-xs text-muted-strong">{error}</span>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRetry();
            }}
            className="px-4 py-2 rounded-xl bg-ink text-white text-sm font-semibold"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

/** Compact passport-in-wallet used beside other pages (e.g. the Marketplace). Clicking opens the Passport page. */
export default function PassportShowcase() {
  const { card, photo, error, ready, retry } = usePassportCard();
  const reduce = useReducedMotion();
  const [loadedAtMount] = useState(ready); // data already here when the page opened: reveal it directly, no glass
  const complete = card?.progress.isComplete ?? false;
  const dur = reduce ? 0 : 0.45;
  return (
    <Link to="/passport" className="block" aria-label="Open your passport" data-testid="passport-showcase">
      <PassportWallet label={card?.passport ? `${passportNumber(card.passport.id)} DOSSIER` : "PR-DRAFT DOSSIER"}>
        <div className="relative">
          {ready && card ? (
            <motion.div
              initial={loadedAtMount ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: dur }}
              style={!complete ? { filter: "blur(7px)" } : undefined}
              data-testid="passport-data"
            >
              <PassportCard card={card} photoUrl={photo} />
            </motion.div>
          ) : (
            <div style={{ width: CARD_W, height: 620 }} aria-hidden="true" />
          )}
          {/* Glass sits over the card only while the real data is loading (or failed); it fades out once the data is here. */}
          <AnimatePresence>
            {!ready && (
              <motion.div key="glass" className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: dur }}>
                <GlassCard error={error} onRetry={retry} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </PassportWallet>
    </Link>
  );
}
