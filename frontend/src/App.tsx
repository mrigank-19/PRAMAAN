import { Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing";
import Intro from "./pages/Intro";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Placeholder from "./pages/Placeholder";
import RequireAuth from "./components/RequireAuth";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/intro" element={<Intro />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/login" element={<Login />} />

      {/* Built in Stage 2 */}
      <Route
        path="/onboarding"
        element={
          <RequireAuth>
            <Placeholder
              title="Business onboarding"
              stageNote="Built in Stage 2: business details, identity check, connect your first data source, and consent."
            />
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
