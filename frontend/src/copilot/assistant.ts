// Dialogue logic for the dashboard copilot. The trained model (nlu.ts) only works out what the owner wants;
// every fact is read from our backend and every change is applied by the backend after the owner reviews it
// (and enters their account password for email, phone and lender sharing).
// Adapted from the PRAMAAN Copilot project's assistant, wired to CredBridge data instead of its demo record.
import { api } from "../lib/api";
import { infer, lexiconMatch, Model } from "./nlu";

export const FIELDS = ["business name", "owner name", "email", "phone", "address"] as const;
type Field = (typeof FIELDS)[number];

export interface Proposal {
  kind: "edit" | "share";
  target: string; // field name, or lender id for share
  label: string; // what the owner sees, e.g. "email" or "Anchor Commercial Bank"
  before: string;
  after: string;
  needsPassword: boolean;
}

export interface Reply {
  text: string;
  rows?: [string, string][];
  suggestions?: string[];
  proposal?: Proposal;
  valueField?: Field; // the next message is taken literally as the new value of this field
}

interface Lender {
  id: string;
  name: string;
  shared: boolean;
}

interface Invoice {
  number: string;
  buyer: string;
  amount: number;
  date: string;
  shipment: string | null;
  matchedPayment: { reference: string; date: string; amount: number; counterparty: string } | null;
  outstanding: number;
  flags: string[];
}

interface Payment {
  reference: string;
  date: string;
  amount: number;
  counterparty: string;
  description: string;
}

interface OwnerScore {
  net_score: number | null;
  band: string | null;
  excluded: boolean;
  message?: string;
}

const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const SENSITIVE: string[] = ["email", "phone"];
const ACTION_LABEL: Record<string, string> = {
  account_created: "Account created",
  source_connected: "Data source connected",
  passport_issued: "Passport issued",
  passport_anchored: "Passport recorded on blockchain",
  passport_anchor_failed: "Blockchain recording failed",
  passport_shared: "Passport shared",
  share_revoked: "Access revoked",
  loan_applied: "Loan application sent",
  copilot_profile_change: "Profile changed",
  copilot_password_failed: "Wrong password on a change",
  consent_updated: "Access changed",
  consent_expired: "Access ended",
  share_link_created: "Share link created",
  share_link_revoked: "Share link turned off",
  share_link_viewed: "Share link opened",
  source_resynced: "Data source resynced",
  document_uploaded: "Document uploaded",
  document_confirmed: "Document confirmed",
  document_edited: "Document edited",
  document_deleted: "Document removed",
};

export class Assistant {
  private dialog: { phase: "idle" | "field" | "value"; field?: Field } = { phase: "idle" };
  private pending: Proposal | null = null;
  private lastInvoice: string | null = null;

  constructor(private model: Model) {}

  /** Called by the chat window when the owner cancels or saves a proposal card. */
  clearPending() {
    this.pending = null;
    this.dialog = { phase: "idle" };
  }

  async confirm(p: Proposal, password: string): Promise<string> {
    const r = await api<{ text: string }>("/api/copilot/apply", {
      method: "POST",
      body: { kind: p.kind, target: p.target, value: p.after, before: p.before, password: p.needsPassword ? password : undefined },
    });
    this.clearPending();
    return r.text;
  }

  async handle(message: string, opts: { literalValue?: boolean } = {}): Promise<Reply> {
    const raw = message.trim();
    if (!raw || raw.length > 1000) return { text: "Type a message of up to 1000 characters." };

    // The owner answered "What is the new email?": take the whole message as the value, no guessing.
    if (opts.literalValue && this.dialog.phase === "value" && this.dialog.field) {
      return this.propose(this.dialog.field, raw);
    }

    // A suggestion chip like "Share with Anchor Commercial Bank".
    const shareWith = /^share (?:my passport )?with (.+)$/i.exec(raw);
    if (shareWith) {
      const lenders = await api<Lender[]>("/api/sharing");
      const lender = lenders.find((l) => l.name.toLowerCase() === shareWith[1].trim().toLowerCase());
      if (lender) return this.proposeShare(lender);
    }

    const n = infer(raw, this.model);
    const s = n.slots;

    // Plain "set X to Y" sentences: take them literally.
    const assignment =
      /^(?:please\s+)?(?:(?:change|set|update|rename)\s+(?:(?:my|the)\s+)?(business name|owner name|address)\s+to|(?:(?:my|the)\s+)?(business name|owner name)\s+is)\s+(.+)$/iu.exec(
        raw,
      );
    if (assignment) {
      const field = (assignment[1] || assignment[2]).toLowerCase() as Field;
      return this.propose(field, assignment[3].replace(/[.!?।]$/u, "").trim());
    }

    if (n.intent === "cancel") {
      this.clearPending();
      return { text: "Cancelled. Nothing was changed." };
    }
    if (n.intent === "confirm") {
      return this.pending
        ? { text: "Check the card and press Save to confirm.", proposal: this.pending }
        : { text: "There's nothing waiting for confirmation." };
    }
    if (n.intent === "clarify" || n.intent === "out_of_scope") return this.clarification();

    if (n.intent === "edit_field") {
      const field = (s.field as Field | undefined) ?? this.dialog.field;
      if (!field) {
        this.dialog = { phase: "field" };
        return { text: "Which detail should change?", suggestions: FIELDS.map((f) => "Change my " + f) };
      }
      if (!s.value) {
        this.dialog = { phase: "value", field };
        return { text: "What is the complete new " + field + "?", valueField: field };
      }
      return this.propose(field, s.value);
    }

    if (n.intent === "read_passport" || n.intent === "preview_lender_share") {
      if (/\bwho (?:can see|has access to)|\b(?:is|has) (?:my |the )?(?:business )?passport (?:been )?shared|\bis (?:my |the )?passport private/i.test(raw)) {
        const shared = (await api<Lender[]>("/api/sharing")).filter((l) => l.shared);
        return shared.length
          ? { text: "Your passport is shared with " + shared.map((l) => l.name).join(", ") + "." }
          : { text: "Your passport is private. No lender has access yet." };
      }
    }

    if (n.intent === "read_passport") {
      const profile = await api<Record<Field, string | null>>("/api/copilot/profile");
      const requested = new Set<Field>();
      for (const part of raw.split(/\s+(?:and|as well as)\s+|[,;&]/iu)) {
        const tokens = part.toLowerCase().replace(/[?!.,।]/gu, " ").trim().split(/\s+/u);
        let field = lexiconMatch(tokens, this.model.lexicons.fields)?.label.replace(/_/g, " ") as Field | undefined;
        if (/\bname of (?:the |my |this )?(?:business|company|firm|shop)\b/i.test(part)) field = "business name";
        if (/\bname of (?:the |my )?owner\b/i.test(part)) field = "owner name";
        if (field) requested.add(field);
      }
      if (!requested.size && s.field) requested.add(s.field as Field);
      if (requested.size === 1) {
        const [field] = [...requested];
        return { text: profile[field] || "No " + field + " is on file." };
      }
      const selected = requested.size ? [...requested] : [...FIELDS];
      return { text: requested.size ? "Here are those details." : "Your business details:", rows: selected.map((f) => [f, profile[f] || "Not on file"]) };
    }

    if (n.intent === "explain_score") {
      let score: OwnerScore;
      try {
        score = await api<OwnerScore>("/api/score");
      } catch {
        return { text: "Your score isn't available yet. Finish connecting your data first." };
      }
      if (score.excluded || score.net_score == null) return { text: score.message ?? "Your score is on hold right now." };
      const asked = /^(?:what(?: is|'s|’s)|show(?: me)?|tell me) (?:my |the )?(?:current |latest )?(?:business |credibility |credit )?score[?!.]*$/i.test(raw);
      return {
        text:
          "Your score is " + score.net_score + " out of 100 (" + score.band + ")." +
          (asked ? "" : " How the score is calculated is CredBridge's own model, so I can't share a breakdown of it."),
      };
    }

    const explicitInvoice = /\b(?:invoice|bill)\s*(?:(?:number|no\.?)\s*)?#?\s*((?:[a-z]+-)*\d+)\b/i.exec(raw)?.[1];
    const invoiceFollowUp = /^(?:explain (?:the|that) discrepanc(?:y|ies)|what (?:about|is) (?:the )?(?:shipment|outstanding balance|total)(?: reference)?)\s*[?.!]*$/iu.test(raw);
    const invoiceNo = explicitInvoice || s.invoice || (invoiceFollowUp ? this.lastInvoice : null) || (["find_payments", "link_payment"].includes(n.intent) ? this.lastInvoice : null);

    if (n.intent === "explain_invoice" || (invoiceFollowUp && this.lastInvoice)) {
      if (!invoiceNo) return { text: "Which invoice? For example: explain invoice 10005." };
      let i: Invoice;
      try {
        i = await api<Invoice>("/api/copilot/invoices/" + encodeURIComponent(invoiceNo));
      } catch {
        return { text: "I couldn't find invoice " + invoiceNo + " in your records." };
      }
      this.lastInvoice = invoiceNo;
      if (/\bhow much (?:do i owe|is (?:still )?(?:due|outstanding|unmatched))|\bwhat(?: is|'s|’s) (?:the )?(?:outstanding|remaining) balance/i.test(raw)) {
        return { text: "The unpaid balance on " + i.number + " is " + money(i.outstanding) + "." };
      }
      if (/\btotal\b/i.test(raw) && !/\band\b/i.test(raw) && /^(?:what|show|give|tell)\b/i.test(raw)) {
        return { text: i.number + " totals " + money(i.amount) + "." };
      }
      const paid = i.matchedPayment
        ? " A bank deposit of the same amount from " + i.matchedPayment.counterparty + " arrived on " + i.matchedPayment.date + ", so it is paid."
        : " No bank deposit for this amount has been found yet, so " + money(i.outstanding) + " is unconfirmed.";
      const flags = i.flags.length ? " Verification flagged it: " + i.flags[0] : "";
      return {
        text: i.number + " to " + i.buyer + " on " + i.date + " for " + money(i.amount) + "." + paid + flags,
        rows: [
          ["Shipment", i.shipment ?? "No shipment record"],
          ["Payment", i.matchedPayment ? i.matchedPayment.reference + " on " + i.matchedPayment.date : "Not found"],
          ["Unpaid", money(i.outstanding)],
          ["Verification", i.flags.length ? "Flagged" : "No issues"],
        ],
        suggestions: i.matchedPayment ? [] : ["Find matching payments for invoice " + invoiceNo],
      };
    }

    if (n.intent === "find_payments" || n.intent === "link_payment") {
      if (!invoiceNo) return { text: "Which invoice should I match? For example: find payments for invoice 10005." };
      let list: Payment[];
      try {
        list = await api<Payment[]>("/api/copilot/invoices/" + encodeURIComponent(invoiceNo) + "/payments");
      } catch {
        return { text: "I couldn't find invoice " + invoiceNo + " in your records." };
      }
      this.lastInvoice = invoiceNo;
      const note = n.intent === "link_payment" ? " Linking happens automatically during verification, so there's nothing to link by hand." : "";
      if (!list.length) return { text: "No bank deposit matches invoice " + invoiceNo + " (same amount, within 60 days)." + note };
      return {
        text: list.length + " matching deposit" + (list.length === 1 ? "" : "s") + " for invoice " + invoiceNo + "." + note,
        rows: list.map((p): [string, string] => [p.reference, p.date + " · " + money(p.amount) + " · " + p.counterparty]),
      };
    }

    if (n.intent === "preview_lender_share") {
      const [lenders, passport] = await Promise.all([api<Lender[]>("/api/sharing"), api<{ passport: unknown }>("/api/passport").then((r) => r.passport).catch(() => null)]);
      const shared = lenders.filter((l) => l.shared).map((l) => l.name);
      const notShared = lenders.filter((l) => !l.shared);
      if (!passport) return { text: "Generate your passport on the dashboard first. Then I can share it with a lender." };
      return {
        text:
          "A lender you share with sees your business name, industry, score, verification summary and passport fingerprint. " +
          (shared.length ? "Shared now with: " + shared.join(", ") + "." : "Your passport is private right now.") +
          (notShared.length ? " Pick a lender to share with:" : ""),
        suggestions: notShared.slice(0, 6).map((l) => "Share with " + l.name),
      };
    }

    if (n.intent === "activity_history") {
      const events = await api<{ at: string; action: string; detail: string | null }[]>("/api/copilot/activity");
      if (/\b(?:last|latest|most recent)\s+(?:change|update|edit)\b/i.test(raw)) {
        const last = events.find((e) => e.action === "copilot_profile_change");
        return { text: last ? "Last change: " + (last.detail ?? "") + " on " + last.at.slice(0, 16) + "." : "There are no saved changes yet." };
      }
      if (!events.length) return { text: "There is no recorded activity yet." };
      return {
        text: "Your recent activity, newest first:",
        rows: events.slice(0, 10).map((e): [string, string] => [ACTION_LABEL[e.action] ?? e.action, e.at.slice(0, 16) + (e.detail ? " · " + e.detail : "")]),
      };
    }

    return this.clarification();
  }

  private clarification(): Reply {
    return {
      text: "I can help with your passport details, score, invoices, payments, lender sharing and activity. Which one?",
      suggestions: ["Show my details", "What is my score", "Explain invoice 10005", "Who can see my passport", "Show my activity"],
    };
  }

  private async propose(field: Field, value: string): Promise<Reply> {
    const profile = await api<Record<Field, string | null>>("/api/copilot/profile");
    const before = profile[field] ?? "";
    const v = value.trim();
    const problem = validate(field, v);
    if (problem) {
      this.dialog = { phase: "value", field };
      return { text: problem + " What is the complete new " + field + "?", valueField: field };
    }
    if (v === before) return { text: "Your " + field + " is already " + v + "." };
    this.pending = { kind: "edit", target: field, label: field, before, after: v, needsPassword: SENSITIVE.includes(field) };
    this.dialog = { phase: "idle" };
    return {
      text: this.pending.needsPassword ? "Review the change, then enter your account password to save it." : "Review the change before saving.",
      proposal: this.pending,
    };
  }

  private proposeShare(lender: Lender): Reply {
    if (lender.shared) return { text: "Your passport is already shared with " + lender.name + "." };
    this.pending = { kind: "share", target: lender.id, label: "Share passport with " + lender.name, before: "Private", after: "Shared", needsPassword: true };
    return { text: "Review, then enter your account password to share your passport with " + lender.name + ".", proposal: this.pending };
  }
}

export function validate(field: Field, value: string): string | null {
  if (!value || value.length > 160 || /[\x00-\x1f\x7f]/.test(value)) return "That doesn't look like a valid " + field + ".";
  if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "That doesn't look like a valid email.";
  if (field === "phone" && !(/^\+?[\d ()-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, "")))) return "That doesn't look like a valid phone number.";
  return null;
}

let modelPromise: Promise<Model> | null = null;
/** The trained weights are about 5 MB, so they load only when the copilot is first opened. */
export function loadModel(): Promise<Model> {
  modelPromise ??= fetch("/copilot/checkpoint.json").then((r) => {
    if (!r.ok) throw new Error("Could not load the copilot model");
    return r.json();
  });
  return modelPromise;
}
