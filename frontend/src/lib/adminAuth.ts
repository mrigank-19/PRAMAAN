import { api, clearToken, getToken, setToken } from "./api";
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
  setToken("admin", session.token);
}

export function isAdminAuthenticated(): boolean {
  return getToken("admin") !== null;
}

export function adminLogout(): void {
  clearToken("admin");
}
