import { parseTs } from "../../lib/format";
import { PassportCard } from "../../lib/passportCard";

const SECTORS: Record<string, string> = {
  textiles: "Textile manufacturing & retail",
  trading: "Wholesale trading",
  manufacturing: "Manufacturing",
  retail: "Retail",
  services: "Business services",
};

export const sectorLabel = (industry: string | null) => (industry ? SECTORS[industry] ?? industry : "—");

/** Short human passport number from the real passport ID, e.g. PR-4821-IND. */
export function passportNumber(id: string | null | undefined): string | null {
  if (!id) return null;
  const n = parseInt(id.replace(/-/g, "").slice(0, 6), 16) % 10000;
  return `PR-${String(n).padStart(4, "0")}-IND`;
}

/** Town and state from an address: the last two comma-separated parts. */
export function location(address: string | null): string {
  if (!address) return "—";
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.slice(-2).join(", ") || address;
}

export function inrShort(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)}L`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export function concentration(pct: number | null | undefined): string {
  if (pct == null) return "—";
  const level = pct < 25 ? "Low" : pct < 45 ? "Moderate" : "High";
  return `${level} (${Math.round(pct)}%)`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = parseTs(iso);
  if (!d) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
}

/* ---- Machine-readable zone (ICAO 9303 style) ---- */

function mrzClean(s: string) {
  return s
    .toUpperCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Z0-9]+/g, "<");
}

function checkDigit(s: string): string {
  const weights = [7, 3, 1];
  let sum = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    const v = c === "<" ? 0 : /[0-9]/.test(c) ? Number(c) : c.charCodeAt(0) - 55;
    sum += v * weights[i % 3]!;
  }
  return String(sum % 10);
}

function yymmdd(iso: string | null | undefined): string {
  if (!iso) return "<<<<<<";
  const d = iso.slice(0, 10).replace(/-/g, "");
  return d.length === 8 ? d.slice(2) : "<<<<<<";
}

export function mrzLines(card: PassportCard): [string, string] {
  const name = (card.holder.fullName ?? "HOLDER").trim().split(/\s+/);
  const surname = name.length > 1 ? name[name.length - 1]! : name[0]!;
  const given = name.length > 1 ? name.slice(0, -1).join(" ") : "";
  const line1 = `P<IND${mrzClean(surname)}<<${mrzClean(given)}`.padEnd(44, "<").slice(0, 44);
  const docNo = (passportNumber(card.passport?.id) ?? "PR0000IND").replace(/-/g, "").padEnd(9, "<").slice(0, 9);
  const issued = yymmdd(card.passport?.issuedAt);
  const valid = yymmdd(card.passport?.validUntil);
  const body = `${docNo}${checkDigit(docNo)}IND${issued}${checkDigit(issued)}<${valid}${checkDigit(valid)}`;
  const line2 = body.padEnd(43, "<").slice(0, 43) + checkDigit(body.padEnd(43, "<").slice(0, 43));
  return [line1, line2];
}
