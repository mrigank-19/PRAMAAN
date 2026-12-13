import { Navigate, Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Onboarding from "./pages/Onboarding";
import DataSourcesPage from "./pages/app/DataSourcesPage";
import PassportPage from "./pages/app/PassportPage";
import FinancialHealthPage from "./pages/app/FinancialHealthPage";
import MarketplacePage from "./pages/app/MarketplacePage";
import AccessConsentPage from "./pages/app/AccessConsentPage";
import LenderViewPage from "./pages/app/LenderViewPage";
import SharedPassportPage from "./pages/shared/SharedPassportPage";
import BusinessProfilePage from "./pages/app/BusinessProfilePage";
import SettingsPage from "./pages/app/SettingsPage";
import VerifyPage from "./pages/shared/VerifyPage";
import { FrameLayout } from "./pages/app/Shell";
import IdleLogout from "./components/IdleLogout";
import RequireAuth from "./components/RequireAuth";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminLayout from "./components/admin/AdminFrame";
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
    <>
    <IdleLogout />
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/intro" element={<Navigate to="/signup" replace />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/login" element={<Login />} />
      <Route path="/verify" element={<VerifyPage />} />
      <Route path="/verify/:id" element={<VerifyPage />} />
      <Route path="/shared/:token" element={<SharedPassportPage />} />

      <Route
        path="/onboarding"
        element={
          <RequireAuth>
            <Onboarding />
          </RequireAuth>
        }
      />


      <Route path="/verification" element={<Navigate to="/connect-data" replace />} />

      <Route path="/credit-profile" element={<Navigate to="/passport" replace />} />

      {/* Signed-in owner pages share one persistent frame (top bar stays put while the page content changes). */}
      <Route
        element={
          <RequireAuth>
            <FrameLayout />
          </RequireAuth>
        }
      >
        <Route path="/connect-data" element={<DataSourcesPage />} />
        <Route path="/passport" element={<PassportPage />} />
        <Route path="/financial-health" element={<FinancialHealthPage />} />
        <Route path="/dashboard" element={<MarketplacePage />} />
        <Route path="/dashboard/lender-view/:lenderId" element={<LenderViewPage />} />
        <Route path="/sharing" element={<AccessConsentPage />} />
        <Route path="/business-profile" element={<BusinessProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>







      <Route path="/admin/login" element={<AdminLogin />} />

      {/* Admin pages share one persistent frame, like the owner side. */}
      <Route
        element={
          <RequireAdminAuth>
            <AdminLayout />
          </RequireAdminAuth>
        }
      >
        <Route path="/admin" element={<AdminOverview />} />
        <Route path="/admin/smes" element={<AdminSmeManagement />} />
        <Route path="/admin/smes/:id" element={<AdminSmeDetail />} />
        <Route path="/admin/verification" element={<AdminVerification />} />
        <Route path="/admin/analytics" element={<AdminAnalytics />} />
        <Route path="/admin/loans" element={<AdminLoans />} />
        <Route path="/admin/system" element={<AdminSystem />} />
        <Route path="/admin/consent" element={<AdminConsent />} />
      </Route>
    </Routes>
    </>
  );
}
