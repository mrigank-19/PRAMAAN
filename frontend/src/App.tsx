import { Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing";
import Intro from "./pages/Intro";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Onboarding from "./pages/Onboarding";
import ConnectData from "./pages/ConnectData";
import VerificationCentre from "./pages/VerificationCentre";
import CreditProfile from "./pages/CreditProfile";
import Dashboard from "./pages/Dashboard";
import SharingAccess from "./pages/SharingAccess";
import BusinessProfile from "./pages/BusinessProfile";
import AccountSettings from "./pages/AccountSettings";
import VerifyPassport from "./pages/VerifyPassport";
import RequireAuth from "./components/RequireAuth";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminShell from "./components/AdminShell";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminSmeManagement from "./pages/admin/AdminSmeManagement";
import AdminSmeDetail from "./pages/admin/AdminSmeDetail";
import AdminVerification from "./pages/admin/AdminVerification";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import AdminLoans from "./pages/admin/AdminLoans";
import AdminConsent from "./pages/admin/AdminConsent";
import AdminSystem from "./pages/admin/AdminSystem";
import RequireAdminAuth from "./components/RequireAdminAuth";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/intro" element={<Intro />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/login" element={<Login />} />
      <Route path="/verify" element={<VerifyPassport />} />
      <Route path="/verify/:id" element={<VerifyPassport />} />

      <Route
        path="/onboarding"
        element={
          <RequireAuth>
            <Onboarding />
          </RequireAuth>
        }
      />

      <Route
        path="/connect-data"
        element={
          <RequireAuth>
            <ConnectData />
          </RequireAuth>
        }
      />

      <Route
        path="/verification"
        element={
          <RequireAuth>
            <VerificationCentre />
          </RequireAuth>
        }
      />

      <Route
        path="/credit-profile"
        element={
          <RequireAuth>
            <CreditProfile />
          </RequireAuth>
        }
      />

      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <Dashboard />
          </RequireAuth>
        }
      />

      <Route
        path="/sharing"
        element={
          <RequireAuth>
            <SharingAccess />
          </RequireAuth>
        }
      />

      <Route
        path="/business-profile"
        element={
          <RequireAuth>
            <BusinessProfile />
          </RequireAuth>
        }
      />

      <Route
        path="/settings"
        element={
          <RequireAuth>
            <AccountSettings />
          </RequireAuth>
        }
      />

      <Route path="/admin/login" element={<AdminLogin />} />

      <Route
        path="/admin"
        element={
          <RequireAdminAuth>
            <AdminShell>
              <AdminOverview />
            </AdminShell>
          </RequireAdminAuth>
        }
      />

      <Route
        path="/admin/smes"
        element={
          <RequireAdminAuth>
            <AdminShell>
              <AdminSmeManagement />
            </AdminShell>
          </RequireAdminAuth>
        }
      />

      <Route
        path="/admin/smes/:id"
        element={
          <RequireAdminAuth>
            <AdminShell>
              <AdminSmeDetail />
            </AdminShell>
          </RequireAdminAuth>
        }
      />

      <Route
        path="/admin/verification"
        element={
          <RequireAdminAuth>
            <AdminShell>
              <AdminVerification />
            </AdminShell>
          </RequireAdminAuth>
        }
      />

      <Route
        path="/admin/analytics"
        element={
          <RequireAdminAuth>
            <AdminShell>
              <AdminAnalytics />
            </AdminShell>
          </RequireAdminAuth>
        }
      />

      <Route
        path="/admin/loans"
        element={
          <RequireAdminAuth>
            <AdminShell>
              <AdminLoans />
            </AdminShell>
          </RequireAdminAuth>
        }
      />

      <Route
        path="/admin/system"
        element={
          <RequireAdminAuth>
            <AdminShell>
              <AdminSystem />
            </AdminShell>
          </RequireAdminAuth>
        }
      />

      <Route
        path="/admin/consent"
        element={
          <RequireAdminAuth>
            <AdminShell>
              <AdminConsent />
            </AdminShell>
          </RequireAdminAuth>
        }
      />

      <Route path="*" element={<Landing />} />
    </Routes>
  );
}
