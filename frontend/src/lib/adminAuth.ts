import { api, clearToken, getToken, setToken, SESSION_ENDED_EVENT } from "./api";
import { clearPageCache } from "./pageCache";
import type { SessionUser } from "./auth";

// Admin sessions are separate from SME sessions, so both can be signed in
// in the same browser.
export async function adminLogin(email: string, password: string): Promise<void> {
  const session = await api<{ token: string; user: SessionUser }>("/api/auth/login", {
    method: "POST",
    body: { email, password },
    realm: "admin",
  });
  if (session.user.role !== "ADMIN") {
    throw new Error("This account does not have admin access.");
  }
  clearPageCache(); // a new admin sign-in never inherits older cached data
  setToken("admin", session.token);
}

export function isAdminAuthenticated(): boolean {
  return getToken("admin") !== null;
}

export function adminLogout(): void {
  clearToken("admin");
  clearPageCache();
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
}
