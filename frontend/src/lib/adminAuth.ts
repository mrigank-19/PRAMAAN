// Separate session from the SME-facing login, so an admin and an SME
// account can exist in the same browser without clashing. Hardcoded demo
// credentials — fine for a hackathon demo, replaced by real admin accounts
// (role = 'admin' in the `users` table) once there's a backend.

const ADMIN_SESSION_KEY = "cb_admin_session";
const DEMO_EMAIL = "admin@credbridge.demo";
const DEMO_PASSWORD = "admin123";

export function adminLogin(email: string, password: string): boolean {
  if (email === DEMO_EMAIL && password === DEMO_PASSWORD) {
    localStorage.setItem(ADMIN_SESSION_KEY, "true");
    return true;
  }
  return false;
}

export function isAdminAuthenticated(): boolean {
  return localStorage.getItem(ADMIN_SESSION_KEY) === "true";
}

export function adminLogout(): void {
  localStorage.removeItem(ADMIN_SESSION_KEY);
}
