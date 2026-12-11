// Which lenders the passport has been shared with, and revoking that
// access. Local-only for the demo; a real backend writes this to the
// `offers`/consent tables and anchors the revocation on-chain later.

function storageKey(smeId: string): string {
  return `cb_shared_lenders_${smeId}`;
}

export function getSharedLenderIds(smeId: string): Set<string> {
  const raw = localStorage.getItem(storageKey(smeId));
  return new Set(raw ? (JSON.parse(raw) as string[]) : []);
}

export function shareWithLender(smeId: string, lenderId: string): void {
  const ids = getSharedLenderIds(smeId);
  ids.add(lenderId);
  localStorage.setItem(storageKey(smeId), JSON.stringify([...ids]));
}

export function revokeLender(smeId: string, lenderId: string): void {
  const ids = getSharedLenderIds(smeId);
  ids.delete(lenderId);
  localStorage.setItem(storageKey(smeId), JSON.stringify([...ids]));
}
