// Single place the browser talks to the Spring Boot backend. The scoring
// service is never called from here; the backend calls it.

export const API_BASE: string = import.meta.env.VITE_API_URL ?? "http://localhost:8080";

/** Fired whenever the signed-in session ends (logout, idle, expired) so in-memory caches can drop. */
export const SESSION_ENDED_EVENT = "pm:session-ended";

export type Realm = "sme" | "admin";

const TOKEN_KEY: Record<Realm, string> = { sme: "cb_token", admin: "cb_admin_token" };
const LOGIN_PATH: Record<Realm, string> = { sme: "/login", admin: "/admin/login" };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getToken(realm: Realm): string | null {
  return localStorage.getItem(TOKEN_KEY[realm]);
}

export function setToken(realm: Realm, token: string): void {
  localStorage.setItem(TOKEN_KEY[realm], token);
}

export function clearToken(realm: Realm): void {
  localStorage.removeItem(TOKEN_KEY[realm]);
}

interface Options {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  realm?: Realm;
}

export async function api<T>(path: string, { method = "GET", body, realm = "sme" }: Options = {}): Promise<T> {
  const token = getToken(realm);
  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      `Couldn't reach the CredBridge backend at ${API_BASE}. Make sure it is running (cd backend && mvn spring-boot:run).`,
      0
    );
  }

  if (res.status === 401 && token) {
    // Expired or invalid session: drop it and send the user to sign in again.
    clearToken(realm);
    window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
    window.location.assign(LOGIN_PATH[realm]);
    throw new ApiError("Your session has expired. Please sign in again.", 401);
  }

  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) {
    const body = data as { message?: unknown } | null;
    const message =
      typeof body?.message === "string" && body.message ? body.message : `Request failed (HTTP ${res.status}).`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
