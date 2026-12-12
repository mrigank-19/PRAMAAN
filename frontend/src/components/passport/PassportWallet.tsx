import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { CARD_W } from "./PassportCard";

const SIDE = 28; // wallet is wider than the card by this much on each side
const CARD_TOP = 62; // where the card sits inside the wallet

// The "pull the passport out of the wallet" animation plays once per page load, then never again
// (switching tabs must not replay it). logout resets it so the next sign-in plays it once more.
let introPlayed = false;
export function resetPassportIntro() {
  introPlayed = false;
}
window.addEventListener("pm:session-ended", resetPassportIntro);

/**
 * Dark leather-style sleeve with the passport card sliding up out of it.
 * The whole thing is designed at a fixed width and scaled down to fit narrow screens.
 */
export default function PassportWallet({
  label,
  children,
  overlay,
  printable = false,
}: {
  label: string;
  children: ReactNode;
  overlay?: ReactNode;
  printable?: boolean;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [play] = useState(() => !introPlayed && !reduce);
  useEffect(() => {
    introPlayed = true;
  }, []);
  const [scale, setScale] = useState(1);
  const [cardH, setCardH] = useState(640);
  const designW = CARD_W + SIDE * 2;

  useLayoutEffect(() => {
    const measure = () => {
      if (outer.current) setScale(Math.min(1, outer.current.clientWidth / designW));
      if (cardRef.current) setCardH(cardRef.current.offsetHeight);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (outer.current) ro.observe(outer.current);
    if (cardRef.current) ro.observe(cardRef.current);
    return () => ro.disconnect();
  }, [designW]);

  const totalH = CARD_TOP + cardH + 8;

  return (
    <div ref={outer} className="w-full flex justify-center" style={{ height: totalH * scale }}>
      <div className="relative shrink-0" style={{ width: designW, height: totalH, transform: `scale(${scale})`, transformOrigin: "top center" }}>
        {/* Sleeve */}
        <div className="absolute left-0 right-0 top-0 h-[230px] rounded-[26px] bg-gradient-to-b from-[#2A2A2A] to-[#1B1B1B] border border-[#333] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_40px_rgba(0,0,0,0.25)]">
          <div className="absolute inset-[7px] rounded-[20px] border border-dashed border-white/10 pointer-events-none" />
          <div className="flex items-center justify-between px-6 pt-5">
            <span className="flex items-center gap-2 font-mono text-[11px] text-white/70">
              <span className="w-2 h-2 rounded-full bg-[#4FD1C5] shadow-[0_0_8px_#4FD1C5]" aria-hidden="true" />[ {label} ]
            </span>
            <span className="px-3 py-1 rounded-full border border-white/20 text-white/85 text-[11px] font-semibold">Passport</span>
          </div>
          <div className="absolute left-5 right-5 top-[52px] h-3 rounded-full bg-black/60 shadow-[inset_0_2px_4px_rgba(0,0,0,0.8)]" aria-hidden="true" />
        </div>

        {/* Card: tucked in the sleeve (only its top edge showing), then pulled up and out. The wallet never moves.
            Pure CSS keyframes (see .pm-pull in app.css): they run off the main thread, so a busy page can't make them skip. */}
        <div
          ref={cardRef}
          className={`absolute ${play ? "pm-pull" : ""} ${printable ? "pm-print" : ""}`}
          style={{ left: SIDE, top: CARD_TOP }}
        >
          {play && <div className="pm-pull-shadow absolute inset-0 rounded-[18px] -z-10 pointer-events-none" aria-hidden="true" />}
          <div className={play ? "pm-pull-clip" : undefined}>{children}</div>
          {overlay}
        </div>
      </div>
    </div>
  );
}
