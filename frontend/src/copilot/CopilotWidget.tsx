import { FormEvent, useEffect, useRef, useState } from "react";
import { errorMessage } from "../lib/useAsync";
import { Assistant, loadModel, Proposal, Reply } from "./assistant";

interface Msg {
  from: "you" | "copilot";
  reply: Reply;
  done?: boolean; // proposal card already saved or cancelled
}

const WELCOME: Reply = {
  text: "Hi! I'm your CredBridge copilot. Ask about your details, score, invoices or lender sharing, or ask me to change a detail.",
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
    <>
      <button className="cb-btn cb-btn-primary" data-testid="copilot-toggle" onClick={() => setOpen((v) => !v)}
        style={{ position: "fixed", right: 20, bottom: 20, zIndex: 50, borderRadius: 999, padding: "12px 18px", boxShadow: "0 4px 16px rgba(0,0,0,.4)" }}>
        {open ? "Close copilot" : "Copilot"}
      </button>
      {open && (
        <div data-testid="copilot-panel" role="dialog" aria-label="Copilot"
          style={{ position: "fixed", right: 20, bottom: 76, zIndex: 50, width: "min(400px, calc(100vw - 40px))", height: "min(560px, calc(100vh - 120px))",
            display: "flex", flexDirection: "column", background: "var(--cb-surface)", border: "1px solid var(--cb-border)", borderRadius: 14, boxShadow: "0 8px 32px rgba(0,0,0,.5)" }}>
          <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--cb-border)", fontWeight: 600 }}>
            Copilot <span style={{ color: "var(--cb-text-dim)", fontWeight: 400, fontSize: 12 }}>· runs a trained model in your browser</span>
          </div>
          <div ref={listRef} data-testid="copilot-messages" style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
            {msgs.map((m, i) => (
              <Bubble key={i} msg={m} busy={busy} onSuggestion={(t) => void send(t)}
                onCancel={() => { assistant?.clearPending(); closeCard(i); push({ from: "copilot", reply: { text: "Cancelled. Nothing was changed." } }); }}
                onSave={async (password) => {
                  if (!assistant || !m.reply.proposal) return;
                  const text = await assistant.confirm(m.reply.proposal, password);
                  closeCard(i);
                  push({ from: "copilot", reply: { text } });
                }} />
            ))}
            {busy && <div style={{ color: "var(--cb-text-dim)", fontSize: 13 }}>Thinking…</div>}
            {!assistant && !loadError && <div style={{ color: "var(--cb-text-dim)", fontSize: 13 }}>Loading the assistant…</div>}
            {loadError && <div className="cb-error">{loadError}</div>}
          </div>
          <form onSubmit={onSubmit} style={{ display: "flex", gap: 8, padding: 12, borderTop: "1px solid var(--cb-border)" }}>
            <input data-testid="copilot-input" className="cb-input" value={input} onChange={(e) => setInput(e.target.value)} disabled={!assistant}
              placeholder={valueField ? "New " + valueField : "Ask or tell me what to change"} maxLength={1000} style={{ flex: 1 }} />
            <button className="cb-btn cb-btn-primary" type="submit" disabled={!assistant || busy || !input.trim()}>Send</button>
          </form>
        </div>
      )}
    </>
  );
}

function Bubble({ msg, busy, onSuggestion, onCancel, onSave }: {
  msg: Msg; busy: boolean; onSuggestion: (t: string) => void; onCancel: () => void; onSave: (password: string) => Promise<void>;
}) {
  const mine = msg.from === "you";
  const r = msg.reply;
  return (
    <div style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "88%" }}>
      <div data-testid={mine ? "copilot-you" : "copilot-reply"}
        style={{ background: mine ? "var(--cb-accent)" : "var(--cb-bg)", border: mine ? "none" : "1px solid var(--cb-border)", borderRadius: 12, padding: "8px 12px", whiteSpace: "pre-wrap" }}>
        {r.text}
        {r.rows && r.rows.length > 0 && (
          <table style={{ width: "100%", marginTop: 8, fontSize: 13, borderCollapse: "collapse" }}>
            <tbody>
              {r.rows.map(([k, v], i) => (
                <tr key={i} style={{ borderTop: "1px solid var(--cb-border)" }}>
                  <td style={{ color: "var(--cb-text-dim)", padding: "4px 8px 4px 0", verticalAlign: "top" }}>{k.charAt(0).toUpperCase() + k.slice(1)}</td>
                  <td style={{ padding: "4px 0", wordBreak: "break-word" }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {r.suggestions && r.suggestions.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
          {r.suggestions.map((s) => (
            <button key={s} className="cb-btn" style={{ fontSize: 12, padding: "4px 10px" }} disabled={busy} onClick={() => onSuggestion(s)}>{s}</button>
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
    <form data-testid="copilot-proposal" onSubmit={save} className="cb-card" style={{ marginTop: 6, padding: 10, fontSize: 13 }}>
      <div style={{ fontWeight: 600, textTransform: "capitalize", marginBottom: 4 }}>{p.label}</div>
      <div><span style={{ color: "var(--cb-text-dim)" }}>Before:</span> {p.before || "Not on file"}</div>
      <div><span style={{ color: "var(--cb-text-dim)" }}>After:</span> {p.after}</div>
      {p.needsPassword && (
        <input data-testid="copilot-password" className="cb-input" type="password" autoComplete="current-password" placeholder="Your account password"
          value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: "100%", marginTop: 8 }} />
      )}
      {error && <div className="cb-error" style={{ marginTop: 6 }}>{error}</div>}
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button className="cb-btn cb-btn-primary" type="submit" disabled={saving || (p.needsPassword && !password)}>{saving ? "Saving…" : "Save change"}</button>
        <button className="cb-btn" type="button" disabled={saving} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
