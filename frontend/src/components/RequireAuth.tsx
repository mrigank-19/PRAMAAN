import { Navigate } from "react-router-dom";
import { isAuthenticated } from "../lib/auth";

// Route guard for Stage 1+. Once a real backend/JWT exists, this swaps to
// checking a real token instead of the mock localStorage session flag.
export default function RequireAuth({ children }: { children: React.ReactNode }) {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}
