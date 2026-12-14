// A GSTIN typed on the landing page is carried into onboarding so the owner doesn't type it twice.
// Kept only for this browser tab (sessionStorage) and cleared once business details are saved.
const KEY = "cb_prefill_gstin";

export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function isValidGstin(value: string): boolean {
  return GSTIN_PATTERN.test(value.trim().toUpperCase());
}

export function savePrefillGstin(value: string): void {
  sessionStorage.setItem(KEY, value.trim().toUpperCase());
}

export function readPrefillGstin(): string {
  return sessionStorage.getItem(KEY) ?? "";
}

export function clearPrefillGstin(): void {
  sessionStorage.removeItem(KEY);
}

const NAME_KEY = "pramaan_prefill_name";

// The preview stays in React state until the visitor chooses Get started.
export function savePrefillName(name: string) {
  if (name) sessionStorage.setItem(NAME_KEY, name);
  else sessionStorage.removeItem(NAME_KEY);
}

export function readPrefillName() {
  return sessionStorage.getItem(NAME_KEY) ?? "";
}
