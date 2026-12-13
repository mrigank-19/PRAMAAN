import { FormEvent, useEffect, useRef, useState } from "react";
import { errorMessage } from "../lib/useAsync";
import { Assistant, loadModel, Proposal, Reply } from "./assistant";

interface Msg {
  from: "you" | "copilot"; // "copilot" is the assistant side (shown as PRAI)
  reply: Reply;
  done?: boolean; // proposal card already saved or cancelled
}

const WELCOME: Reply = {
  text: "Hi! I'm PRAI, your PRAMAAN assistant. Ask about your details, score, invoices or lender sharing, or ask me to change a detail.",
  suggestions: ["Show my details", "What is my score", "Explain invoice 10005", "Who can see my passport"],
};

/** Floating chat assistant shown on every signed-in owner page. */
export default function CopilotWidget() {
  const [open, setOpen] = useState(false);
  const [assistant, setAssistant] = useState<Assistant | null>(null);
  const [loadError, setLoadError] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "copilot", reply: WELCOME }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [valueField, setValueField] = useState<string | undefined>();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || assistant) return;
    loadModel()
      .then((m) => setAssistant(new Assistant(m)))
      .catch((e) => setLoadError(errorMessage(e)));
  }, [open, assistant]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs, open]);

  const push = (m: Msg) => setMsgs((prev) => [...prev, m]);

  async function send(text: string) {
    if (!assistant || busy || !text.trim()) return;
    const literal = !!valueField;
    setInput("");
    setValueField(undefined);
    push({ from: "you", reply: { text } });
    setBusy(true);
    try {
      const reply = await assistant.handle(text, { literalValue: literal });
      // A new proposal replaces any older card that is still open.
      if (reply.proposal) setMsgs((prev) => prev.map((m) => (m.reply.proposal ? { ...m, done: true } : m)));
      push({ from: "copilot", reply });
      setValueField(reply.valueField);
    } catch (e) {
      push({ from: "copilot", reply: { text: errorMessage(e) } });
    } finally {
      setBusy(false);
    }
  }

  function closeCard(index: number) {
    setMsgs((prev) => prev.map((m, i) => (i === index ? { ...m, done: true } : m)));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <div className="pm-root">
      <button
        data-testid="copilot-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="fixed right-5 bottom-5 z-50 inline-flex items-center gap-2 pl-3 pr-5 py-3 rounded-full bg-lime text-ink hover:bg-lime-strong border border-ink/10 font-bold text-sm shadow-[0_8px_30px_rgba(0,0,0,0.35)] transition-colors"
      >
        <span className="w-6 h-6 rounded-full bg-ink text-lime flex items-center justify-center font-mono text-[10px] font-bold" aria-hidden="true">AI</span>
        {open ? "Close PRAI" : "PRAI"}
      </button>
      {open && (
        <div
          data-testid="copilot-panel"
          role="dialog"
          aria-label="PRAI"
          className="fixed right-5 bottom-[76px] z-50 flex flex-col overflow-hidden rounded-[24px] bg-ink-dark text-white border border-line-dark shadow-[0_20px_60px_rgba(0,0,0,0.55)]"
          style={{ width: "min(400px, calc(100vw - 40px))", height: "min(580px, calc(100vh - 120px))" }}
        >
          <div className="px-5 py-4 border-b border-line-dark flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-lime" aria-hidden="true" />
            <div>
              <div className="font-display font-extrabold tracking-tight text-lg leading-none">PRAI.</div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50 mt-1">Runs a trained model in your browser</div>
            </div>
          </div>
          <div ref={listRef} data-testid="copilot-messages" className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
            {msgs.map((m, i) => (
              <Bubble
                key={i}
                msg={m}
                busy={busy}
                onSuggestion={(t) => void send(t)}
                onCancel={() => {
                  assistant?.clearPending();
                  closeCard(i);
                  push({ from: "copilot", reply: { text: "Cancelled. Nothing was changed." } });
                }}
                onSave={async (password) => {
                  if (!assistant || !m.reply.proposal) return;
                  const text = await assistant.confirm(m.reply.proposal, password);
                  closeCard(i);
                  push({ from: "copilot", reply: { text } });
                }}
              />
            ))}
            {busy && <div className="font-mono text-[11px] uppercase tracking-widest text-white/50">Thinking…</div>}
            {!assistant && !loadError && <div className="font-mono text-[11px] uppercase tracking-widest text-white/50">Loading the assistant…</div>}
            {loadError && (
              <div role="alert" className="px-3 py-2 rounded-xl bg-bad/15 border border-bad/40 text-sm">
                {loadError}
              </div>
            )}
          </div>
          <form onSubmit={onSubmit} className="flex gap-2 p-3 border-t border-line-dark">
            <input
              data-testid="copilot-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!assistant}
              placeholder={valueField ? "New " + valueField : "Ask or tell me what to change"}
              maxLength={1000}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-canvas border border-line-dark text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-lime disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!assistant || busy || !input.trim()}
              className="px-4 py-2.5 rounded-xl bg-lime text-ink hover:bg-lime-strong font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function Bubble({ msg, busy, onSuggestion, onCancel, onSave }: {
  msg: Msg; busy: boolean; onSuggestion: (t: string) => void; onCancel: () => void; onSave: (password: string) => Promise<void>;
}) {
  const mine = msg.from === "you";
  const r = msg.reply;
  return (
    <div className={`max-w-[88%] ${mine ? "self-end" : "self-start"}`}>
      <div
        data-testid={mine ? "copilot-you" : "copilot-reply"}
        className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
          mine ? "bg-lime text-ink font-medium" : "bg-canvas border border-line-dark text-white/90"
        }`}
      >
        {r.text}
        {r.rows && r.rows.length > 0 && (
          <table className="w-full mt-2 text-[13px] border-collapse">
            <tbody>
              {r.rows.map(([k, v], i) => (
                <tr key={i} className="border-t border-line-dark">
                  <td className="font-mono text-[11px] uppercase tracking-wider text-white/50 py-1.5 pr-3 align-top">{k.charAt(0).toUpperCase() + k.slice(1)}</td>
                  <td className="py-1.5 break-words">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {r.suggestions && r.suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {r.suggestions.map((s) => (
            <button
              key={s}
              disabled={busy}
              onClick={() => onSuggestion(s)}
              className="px-3 py-1.5 rounded-full border border-line-dark text-xs text-white/80 hover:border-lime hover:text-lime transition-colors disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      {r.proposal && !msg.done && <ProposalCard p={r.proposal} onCancel={onCancel} onSave={onSave} />}
    </div>
  );
}

function ProposalCard({ p, onCancel, onSave }: { p: Proposal; onCancel: () => void; onSave: (password: string) => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(password);
    } catch (err) {
      setError(errorMessage(err));
      setPassword("");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form data-testid="copilot-proposal" onSubmit={save} className="mt-2 p-4 rounded-2xl bg-section text-ink text-[13px]">
      <div className="font-mono text-[10px] uppercase tracking-widest text-muted mb-1">Proposed change</div>
      <div className="font-bold capitalize mb-2">{p.label}</div>
      <div><span className="text-muted-strong">Before:</span> {p.before || "Not on file"}</div>
      <div><span className="text-muted-strong">After:</span> {p.after}</div>
      {p.needsPassword && (
        <input
          data-testid="copilot-password"
          type="password"
          autoComplete="current-password"
          placeholder="Your account password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full mt-3 px-3 py-2.5 rounded-xl bg-white border border-line text-sm text-ink focus:outline-none focus:border-ink"
        />
      )}
      {error && (
        <div role="alert" className="mt-2 px-3 py-2 rounded-xl bg-bad/10 border border-bad/30 text-ink">
          {error}
        </div>
      )}
      <div className="flex gap-2 mt-3">
        <button type="submit" disabled={saving || (p.needsPassword && !password)} className="px-4 py-2 rounded-xl bg-lime text-ink hover:bg-lime-strong font-bold border border-ink/10 disabled:opacity-50">
          {saving ? "Saving…" : "Save change"}
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className="px-4 py-2 rounded-xl border border-line text-ink font-semibold hover:border-ink">
          Cancel
        </button>
      </div>
    </form>
  );
}
