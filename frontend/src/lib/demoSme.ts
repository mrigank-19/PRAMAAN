// Which demo persona's data the SME-facing screens show. There's no backend
// yet linking the logged-in account to real connected data, so Connect Data
// and Verification Centre operate on one of the 3 synthetic personas,
// switchable from the UI. Defaults to the genuine persona.

import { listSmes } from "./verification";

const KEY = "cb_demo_sme_id";

export function getDemoSmeId(): string {
  const stored = localStorage.getItem(KEY);
  const smes = listSmes();
  if (stored && smes.some((s) => s.id === stored)) return stored;
  const genuine = smes.find((s) => s.persona_type === "genuine");
  return genuine?.id ?? smes[0].id;
}

export function setDemoSmeId(id: string): void {
  localStorage.setItem(KEY, id);
}
