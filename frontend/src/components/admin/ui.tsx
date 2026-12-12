import { ReactNode } from "react";
import { Link } from "react-router-dom";

/** Small building blocks shared by the admin pages (new PRAMAAN design). */

export function Mono({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`block font-mono text-[11px] tracking-wider uppercase text-muted-strong ${className}`}>{children}</span>;
}

export function Card({ children, className = "", testId }: { children: ReactNode; className?: string; testId?: string }) {
  return (
    <div className={`bg-white rounded-2xl border border-line p-5 ${className}`} data-testid={testId}>
      {children}
    </div>
  );
}

export function DarkCard({ children, className = "", testId }: { children: ReactNode; className?: string; testId?: string }) {
  return (
    <div className={`bg-ink-dark text-white rounded-2xl border border-line-dark p-5 ${className}`} data-testid={testId}>
      {children}
    </div>
  );
}

export function Kpi({ label, value, sub, to, dark = false, testId }: { label: string; value: string; sub?: string; to?: string; dark?: boolean; testId?: string }) {
  const body = (
    <div
      className={`h-full rounded-2xl border p-5 transition-colors ${dark ? "bg-ink-dark border-line-dark text-white" : "bg-white border-line text-ink"} ${
        to ? (dark ? "hover:border-white/30" : "hover:border-ink/40") : ""
      }`}
      data-testid={testId}
    >
      <span className={`block font-mono text-[11px] tracking-wider uppercase ${dark ? "text-white/50" : "text-muted-strong"}`}>{label}</span>
      <span className={`block font-display text-3xl font-extrabold tracking-tight mt-2 ${dark ? "text-lime" : "text-ink"}`}>{value}</span>
      {sub && <span className={`block text-xs mt-1 ${dark ? "text-white/50" : "text-muted"}`}>{sub}</span>}
    </div>
  );
  return to ? (
    <Link to={to} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

type Tone = "ok" | "warn" | "bad" | "info" | "neutral";
const TONES: Record<Tone, string> = {
  ok: "bg-ok/15 text-[#13693b] border-ok/30",
  warn: "bg-warn/15 text-[#8a5a00] border-warn/40",
  bad: "bg-bad/15 text-[#b13a1c] border-bad/40",
  info: "bg-info/15 text-[#3a56c4] border-info/30",
  neutral: "bg-line/60 text-muted-strong border-line",
};

/** Status is always icon + word, never colour alone. */
export function Chip({ tone, children, icon = true }: { tone: Tone; children: ReactNode; icon?: boolean }) {
  const glyph = tone === "ok" ? "✓" : tone === "warn" ? "!" : tone === "bad" ? "✕" : tone === "info" ? "•" : "–";
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${TONES[tone]}`}>
      {icon && (
        <span aria-hidden="true" className="text-[10px]">
          {glyph}
        </span>
      )}
      {children}
    </span>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mb-6 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm">
      {message}
      {onRetry && (
        <button type="button" className="ml-2 underline font-semibold" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Pager({ offset, total, page, onChange }: { offset: number; total: number; page: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-3 mt-4 text-sm">
      <span className="text-muted-strong">
        {total === 0 ? "0" : `${offset + 1} to ${Math.min(offset + page, total)}`} of {total}
      </span>
      <button type="button" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - page))} className="px-3 py-1.5 rounded-lg border border-line bg-white text-xs font-semibold disabled:opacity-40 hover:border-ink">
        Previous
      </button>
      <button type="button" disabled={offset + page >= total} onClick={() => onChange(offset + page)} className="px-3 py-1.5 rounded-lg border border-line bg-white text-xs font-semibold disabled:opacity-40 hover:border-ink">
        Next
      </button>
    </div>
  );
}

/** Filter pills: dark when selected. */
export function Pills<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          aria-pressed={value === o.v}
          className={`px-3.5 py-1.5 rounded-xl text-[13px] font-semibold border transition-colors ${value === o.v ? "bg-ink text-white border-ink" : "bg-white border-line text-ink hover:border-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Table shell: mono column heads, hairline rows. */
export function Table({ head, children, testId, className = "" }: { head: string[]; children: ReactNode; testId?: string; className?: string }) {
  return (
    <div className={`overflow-x-auto rounded-xl border border-line bg-white ${className}`}>
      <table className="w-full text-sm" data-testid={testId}>
        <thead>
          <tr className="bg-card-soft text-left">
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-mono text-[11px] tracking-wider uppercase text-muted-strong font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export const when = (s: string | null | undefined) => (s ? s.slice(0, 16).replace("T", " ") : "—");
