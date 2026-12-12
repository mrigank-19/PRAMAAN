import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { PassportCard as CardData } from "../../lib/passportCard";
import { concentration, formatDate, inrShort, location, mrzLines, passportNumber, sectorLabel } from "./passportFormat";

/** Width the card is designed at; the wrapper scales it to fit. */
export const CARD_W = 440;

function Label({ children }: { children: React.ReactNode }) {
  return <span className="block font-mono text-[7.5px] tracking-[0.08em] text-[#6E6D60] uppercase leading-tight">{children}</span>;
}

function Value({ children, testId }: { children: React.ReactNode; testId?: string }) {
  return (
    <span className="block text-[10.5px] font-bold text-ink uppercase leading-snug" data-testid={testId}>
      {children}
    </span>
  );
}

function Metric({ label, value, sub, testId }: { label: string; value: string; sub: string; testId?: string }) {
  return (
    <div className="rounded-lg border border-[#DCDDD2] bg-white/70 px-2 py-1.5">
      <Label>{label}</Label>
      <span className="block text-[11px] font-bold text-ink leading-tight mt-0.5" data-testid={testId}>
        {value}
      </span>
      <span className="block text-[7.5px] text-[#858474] leading-tight mt-0.5">{sub}</span>
    </div>
  );
}

function Chip() {
  return (
    <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden="true">
      <rect x="0.5" y="0.5" width="25" height="17" rx="3.5" fill="#F1F1EA" stroke="#9A9A8C" />
      <path d="M9 1v16M17 1v16M1 6h8M1 12h8M17 6h8M17 12h8M9 9h8" stroke="#9A9A8C" strokeWidth="0.8" fill="none" />
    </svg>
  );
}

function Stamp() {
  return (
    <svg className="absolute -right-3 bottom-6 w-[62px] h-[62px] opacity-60 pointer-events-none" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="44" fill="none" stroke="#1F6B45" strokeWidth="2" strokeDasharray="3 3" />
      <circle cx="50" cy="50" r="34" fill="none" stroke="#1F6B45" strokeWidth="1.5" />
      <path id="stamp-arc" d="M 22 50 A 28 28 0 1 1 78 50" fill="none" />
      <text fontSize="9" fontFamily="IBM Plex Mono" fill="#1F6B45" letterSpacing="1.5">
        <textPath href="#stamp-arc" startOffset="6%">PRAMAAN • VERIFIED</textPath>
      </text>
      <path d="M38 52 l8 8 l16 -18" fill="none" stroke="#1F6B45" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Portrait({ url, name }: { url: string | null; name: string | null }) {
  const initials = (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <div className="relative w-[124px] h-[150px] rounded-md overflow-hidden border border-[#CFCFC4] bg-[#E6EBE4]">
      {url ? (
        <img src={url} alt="Owner photo from DigiLocker (simulated)" className="w-full h-full object-cover" data-testid="passport-photo" />
      ) : (
        <div className="w-full h-full flex items-center justify-center font-display text-3xl font-extrabold text-[#6E6D60]" data-testid="passport-initials">
          {initials || "—"}
        </div>
      )}
      <div className="absolute inset-0 pm-photo-guilloche pointer-events-none" aria-hidden="true" />
    </div>
  );
}

/**
 * The PRAMAAN SME passport card. Every value comes from the owner's real records.
 * No score reasoning and no fraud information is shown on it, by design.
 */
export default function PassportCard({ card, photoUrl }: { card: CardData; photoUrl: string | null }) {
  const [qr, setQr] = useState<string | null>(null);
  const pid = card.passport?.id ?? null;

  useEffect(() => {
    if (!pid) {
      setQr(null);
      return;
    }
    let live = true;
    QRCode.toDataURL(`${window.location.origin}/verify/${pid}`, { margin: 0, width: 160, color: { dark: "#161616", light: "#FFFFFF" } })
      .then((u) => live && setQr(u))
      .catch(() => live && setQr(null));
    return () => {
      live = false;
    };
  }, [pid]);

  const { holder, business, score, progress, metrics, passport } = card;
  const number = passportNumber(pid);
  const [mrz1, mrz2] = mrzLines(card);
  const anchored = passport?.chainStatus === "anchored";

  const scoreText = !progress.isComplete ? "--" : score.excluded ? "HOLD" : score.netScore != null ? String(score.netScore) : "--";
  const summary = score.excluded
    ? "Score on hold while our team reviews the records."
    : !progress.isComplete
      ? `Verification in progress: ${progress.completed} of ${progress.total} steps done.`
      : passport
        ? `Verified across ${progress.completed} of ${progress.total} checks. Valid until ${formatDate(passport.validUntil)}.`
        : "All checks complete. Ready to issue.";

  return (
    <div
      className="relative bg-[#FBFBF6] text-ink rounded-[18px] border border-[#DCDDD2] overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.25)]"
      style={{ width: CARD_W }}
      data-testid="passport-card"
    >
      <div className="absolute inset-0 pm-guilloche pointer-events-none" aria-hidden="true" />
      <div className="relative p-[18px]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <span className="font-display text-[15px] font-extrabold tracking-tight">PRAMAAN · SME PASSPORT</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[6.5px] leading-tight text-right text-[#6E6D60]">
              OFFICIAL CREDENTIAL ·<br />
              DIGILOCKER VERIFIED
            </span>
            <Chip />
          </div>
        </div>

        {/* Score + summary */}
        <div className="flex gap-3 items-stretch mb-3">
          <div className="w-[128px] shrink-0 rounded-lg bg-[#123524] border border-[#2C6B48] px-3 py-2 text-center" data-testid="passport-score-box">
            <div className="font-display font-extrabold text-lime leading-none">
              <span className="text-[30px]" data-testid="passport-score">
                {scoreText}
              </span>
              {scoreText !== "HOLD" && <span className="text-[15px] text-white/90"> / 100</span>}
            </div>
            <span className="block font-mono text-[6.5px] tracking-wider text-white/70 mt-1">CASH-FLOW PRAMAAN SCORE</span>
          </div>
          <div className="flex-1 min-w-0">
            <span className="block text-[10.5px] font-bold mb-0.5">Passport Summary</span>
            <p className="text-[8.5px] leading-snug text-[#3A3A33]" data-testid="passport-summary">
              {summary}
              {score.band && !score.excluded && progress.isComplete && <> Band: {score.band}.</>}
            </p>
          </div>
        </div>

        {/* Photo + fields */}
        <div className="flex gap-3 mb-3">
          <div className="relative shrink-0">
            <Portrait url={photoUrl} name={holder.fullName} />
            <span className="block mt-1 font-signature text-[24px] leading-none text-[#22223A] text-center truncate w-[124px]" data-testid="passport-signature">
              {holder.fullName ?? ""}
            </span>
            {passport && <Stamp />}
          </div>
          <div className="flex-1 min-w-0 grid grid-cols-2 gap-x-2 gap-y-1.5 content-start">
            <div className="col-span-2">
              <Label>Holder / Managing proprietor</Label>
              <Value testId="passport-holder">{holder.fullName ?? "—"}</Value>
            </div>
            <div className="col-span-2">
              <Label>Business name / Entity</Label>
              <Value testId="passport-business">{business.name ?? "—"}</Value>
            </div>
            <div className="col-span-2">
              <Label>Sector / Category</Label>
              <Value>{sectorLabel(business.industry)}</Value>
            </div>
            <div>
              <Label>Incorporation / Issue date</Label>
              <Value>
                {business.since ?? "—"}
                {business.yearsInOperation != null && ` (ACTIVE ${business.yearsInOperation}+ YRS)`}
              </Value>
            </div>
            <div>
              <Label>Valid until</Label>
              <Value testId="passport-valid">{passport ? formatDate(passport.validUntil) : "NOT ISSUED"}</Value>
            </div>
            <div className="col-span-2">
              <Label>Registered location</Label>
              <Value>{location(business.address)}</Value>
            </div>
            <div className="col-span-2">
              <Label>Government registration</Label>
              <Value>{holder.identityVerified ? "PAN & GSTIN verified via DigiLocker" : "Identity check pending"}</Value>
            </div>
            <div>
              <Label>Passport ID / No</Label>
              <Value testId="passport-number">{number ?? "NOT ISSUED"}</Value>
            </div>
            <div className="flex gap-3">
              <div>
                <Label>Type</Label>
                <Value>P</Value>
              </div>
              <div>
                <Label>Code</Label>
                <Value>IND</Value>
              </div>
            </div>
          </div>
        </div>

        {/* Metrics */}
        <span className="block font-mono text-[8px] font-semibold tracking-[0.1em] text-ink mb-1.5">FINANCIAL METRICS</span>
        <div className="grid grid-cols-3 gap-1.5">
          <Metric label="Annualized cash inflow" value={inrShort(metrics.annualInflow)} sub={`Monthly avg ${inrShort(metrics.avgMonthlyInflow)}`} testId="metric-inflow" />
          <Metric label="Receivable days" value={metrics.receivableDays != null ? `${metrics.receivableDays} days` : "—"} sub="Invoice to payment" />
          <Metric label="Sources verified" value={`${progress.completed} / ${progress.total}`} sub="Verification checks" testId="metric-sources" />
          <Metric label="Customer concentration" value={concentration(metrics.topBuyerSharePct)} sub="Top buyer share of sales" />
          <Metric
            label="Tax compliance"
            value={metrics.gstOnTimePct != null ? `${Math.round(metrics.gstOnTimePct)}% on-time` : "—"}
            sub="GST filings"
          />
          <div className="flex items-center gap-1.5">
            <div className="w-[46px] h-[46px] shrink-0 rounded bg-white border border-[#DCDDD2] p-0.5 flex items-center justify-center" data-testid="passport-qr">
              {qr ? <img src={qr} alt="QR code to verify this passport" className="w-full h-full" /> : <span className="font-mono text-[6px] text-[#858474] text-center">QR ON ISSUE</span>}
            </div>
            <div className="space-y-1">
              <span className="flex items-center gap-1 text-[7px] font-semibold text-[#1F6B45]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1F6B45] text-white text-[6px] flex items-center justify-center">✓</span>
                DigiLocker verified
              </span>
              <span className={`flex items-center gap-1 text-[7px] font-semibold ${anchored ? "text-[#3B4BB8]" : "text-[#858474]"}`}>
                <span className={`w-2.5 h-2.5 rounded-full ${anchored ? "bg-[#3B4BB8]" : "bg-[#C9C9BE]"}`} />
                {anchored ? "Base Sepolia anchor" : "Anchor pending"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Machine-readable zone */}
      <div className="relative bg-[#F1F1EA] border-t border-[#DCDDD2] px-[18px] py-2 font-mono text-[10.5px] leading-[1.45] tracking-[0.06em] text-ink whitespace-pre overflow-hidden" data-testid="passport-mrz">
        <div>{mrz1}</div>
        <div>{mrz2}</div>
      </div>
    </div>
  );
}
