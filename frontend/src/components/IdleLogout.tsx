import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { isAuthenticated, logout } from "../lib/auth";

/** Signed-in owners are logged out after this long with no mouse, keyboard, scroll or touch activity. */
export const IDLE_LIMIT_MS = 15 * 60_000;
const LAST_ACTIVE_KEY = "cb_last_active";
export const IDLE_NOTICE_KEY = "cb_idle_notice";

/** Records activity (shared across browser tabs), and signs the owner out once they have been idle too long. */
export function markActive() {
  localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
}

export function clearActivity() {
  localStorage.removeItem(LAST_ACTIVE_KEY);
}

export default function IdleLogout() {
  const navigate = useNavigate();

  useEffect(() => {
    let lastWrite = 0;
    const onActivity = () => {
      const now = Date.now();
      if (!isAuthenticated() || now - lastWrite < 1000) return;
      lastWrite = now;
      markActive();
    };

    const check = () => {
      if (!isAuthenticated()) return;
      const last = Number(localStorage.getItem(LAST_ACTIVE_KEY) || 0);
      if (!last) {
        markActive(); // a session from before this feature: start counting now
        return;
      }
      if (Date.now() - last >= IDLE_LIMIT_MS) {
        logout();
        sessionStorage.setItem(IDLE_NOTICE_KEY, "1");
        navigate("/login", { replace: true });
      }
    };

    const events: (keyof WindowEventMap)[] = ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "wheel"];
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    const timer = window.setInterval(check, 5000);
    check();
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
      window.clearInterval(timer);
    };
  }, [navigate]);

  return null;
}
