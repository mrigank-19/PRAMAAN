// Mock auth for Stage 1. No backend yet — everything lives in localStorage.
// This gets replaced by real Spring Boot + JWT auth in a later stage.

export interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  password: string; // plaintext mock only — never do this against a real backend
}

const USER_KEY = "cb_user";
const SESSION_KEY = "cb_session";
const INTRO_KEY = "cb_intro_completed";

export function hasCompletedIntro(): boolean {
  return localStorage.getItem(INTRO_KEY) === "true";
}

export function markIntroCompleted(): void {
  localStorage.setItem(INTRO_KEY, "true");
}

export function getStoredUser(): StoredUser | null {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? (JSON.parse(raw) as StoredUser) : null;
}

export function signUp(input: {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
}): StoredUser {
  const user: StoredUser = {
    id: crypto.randomUUID(),
    ...input,
  };
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  return user;
}

// Mock OTP: always "sends" successfully, accepts any 6-digit code.
export function sendOtp(_mobileOrEmail: string): { sent: true } {
  return { sent: true };
}

export function verifyOtp(code: string): boolean {
  return /^\d{6}$/.test(code);
}

export function login(email: string, password: string): StoredUser | null {
  const user = getStoredUser();
  if (user && user.email === email && user.password === password) {
    localStorage.setItem(SESSION_KEY, "true");
    return user;
  }
  return null;
}

export function updateUser(updates: Partial<Pick<StoredUser, "fullName" | "email" | "mobile">>): StoredUser | null {
  const user = getStoredUser();
  if (!user) return null;
  const updated = { ...user, ...updates };
  localStorage.setItem(USER_KEY, JSON.stringify(updated));
  return updated;
}

export function changePassword(currentPassword: string, newPassword: string): boolean {
  const user = getStoredUser();
  if (!user || user.password !== currentPassword) return false;
  localStorage.setItem(USER_KEY, JSON.stringify({ ...user, password: newPassword }));
  return true;
}

export function startSession(): void {
  localStorage.setItem(SESSION_KEY, "true");
}

export function isAuthenticated(): boolean {
  return localStorage.getItem(SESSION_KEY) === "true";
}

export function logout(): void {
  localStorage.removeItem(SESSION_KEY);
}
