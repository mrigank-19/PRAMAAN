import { ReactNode } from "react";

/** Small building blocks shared by the four onboarding steps (PRAMAAN theme). */
export const inputCls =
  "w-full px-4 py-3 rounded-xl bg-white border border-line text-sm text-ink transition-colors focus:outline-none focus:border-ink focus:ring-2 focus:ring-ink/10";

export function StepHead({ label, title, text }: { label: string; title: string; text: ReactNode }) {
  return (
    <div className="mb-7">
      <p className="font-mono text-[11px] uppercase tracking-widest text-muted mb-2">{label}</p>
      <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink mb-2">{title}.</h2>
      <p className="text-sm text-muted-strong leading-relaxed">{text}</p>
    </div>
  );
}

export function Label({ htmlFor, children, hint }: { htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div className="mb-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-ink">
        {children}
      </label>
      {hint && <span className="text-[11px] text-muted">{hint}</span>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="mb-5 px-4 py-3 rounded-xl bg-bad/10 border border-bad/30 text-sm text-ink flex gap-2">
      <span className="text-bad font-bold" aria-hidden="true">!</span>
      <span>{message}</span>
    </div>
  );
}

export function LimeButton({ children, disabled, onClick, type = "button" }: { children: ReactNode; disabled?: boolean; onClick?: () => void; type?: "button" | "submit" }) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className="w-full mt-2 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-lime text-ink hover:bg-lime-strong font-bold text-sm border border-ink/10 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
    >
      {children}
    </button>
  );
}
