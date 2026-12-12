import { api, clearToken, getToken, setToken, SESSION_ENDED_EVENT } from "./api";

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  role: "SME_OWNER" | "ADMIN";
  smeId: string | null;
}

interface Session {
  token: string;
  user: SessionUser;
}

const USER_KEY = "cb_user";
export function getStoredUser(): SessionUser | null {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? (JSON.parse(raw) as SessionUser) : null;
}

function startSession(session: Session): SessionUser {
  localStorage.setItem("cb_last_active", String(Date.now())); // starts the 15-minute idle clock
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT)); // a new sign-in never inherits the last user's cached data
  setToken("sme", session.token);
  localStorage.setItem(USER_KEY, JSON.stringify(session.user));
  return session.user;
}

export async function signUp(input: {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
}): Promise<SessionUser> {
  return startSession(await api<Session>("/api/auth/signup", { method: "POST", body: input }));
}

export async function login(email: string, password: string): Promise<SessionUser> {
  const session = await api<Session>("/api/auth/login", { method: "POST", body: { email, password } });
  if (session.user.role !== "SME_OWNER") {
    throw new Error("This is an admin account. Use the admin login at /admin/login.");
  }
  return startSession(session);
}

export function isAuthenticated(): boolean {
  return getToken("sme") !== null;
}

export function logout(): void {
  clearToken("sme");
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem("cb_last_active");
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
}

export async function fetchMe(): Promise<SessionUser> {
  return api<SessionUser>("/api/me");
}

export async function updateProfile(input: { fullName: string; email: string; mobile: string }): Promise<SessionUser> {
  const user = await api<SessionUser>("/api/me", { method: "PUT", body: input });
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  return user;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await api("/api/me/password", { method: "POST", body: { currentPassword, newPassword } });
}

// Mock OTP: the demo build has no SMS provider, so any 6-digit code passes.
export function sendOtp(_mobileOrEmail: string): { sent: true } {
  return { sent: true };
}

export function verifyOtp(code: string): boolean {
  return /^\d{6}$/.test(code);
}
