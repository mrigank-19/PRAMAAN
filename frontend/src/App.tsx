import { Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing";
import Intro from "./pages/Intro";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Onboarding from "./pages/Onboarding";
import Placeholder from "./pages/Placeholder";
import RequireAuth from "./components/RequireAuth";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/intro" element={<Intro />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/login" element={<Login />} />

      <Route
        path="/onboarding"
        element={
          <RequireAuth>
            <Onboarding />
          </RequireAuth>
        }
      />

      {/* Built in Stage 5 */}
      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <Placeholder
              title="Dashboard"
              stageNote="Built in Stage 5: your passport, verification progress, and top lender offers."
            />
          </RequireAuth>
        }
      />

      <Route path="*" element={<Landing />} />
    </Routes>
  );
}
