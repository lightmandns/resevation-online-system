import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { RestaurantProvider } from './context/RestaurantContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { StaffLayout } from './components/layout/StaffLayout';
import { HomePage } from './pages/public/HomePage';
import { SwimmingPoolPage } from './pages/public/SwimmingPoolPage';
import { MomentsPage } from './pages/public/MomentsPage';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/auth/AuthPages';
import { ReservationsPage } from './pages/customer/ReservationsPage';
import { NewReservationPage } from './pages/customer/NewReservationPage';
import { ReservationDetailPage } from './pages/customer/ReservationDetailPage';
import { PaymentPage } from './pages/customer/PaymentPage';
import { PreOrderMenuPage } from './pages/customer/PreOrderMenuPage';
import { ReceiptPage } from './pages/customer/ReceiptPage';
import { NotificationsPage } from './pages/customer/NotificationsPage';
import { ProfilePage } from './pages/customer/ProfilePage';
import { ManagerDashboardPage } from './pages/staff/ManagerDashboardPage';
import { AdminReservationsPage } from './pages/staff/AdminReservationsPage';
import {
  AdminMenuRequestsPage,
  AdminPaymentsPage,
} from './pages/staff/AdminPaymentsAndRequestsPage';
import {
  AdminBlocksPage,
  AdminMenusPage,
  AdminPromotionsPage,
} from './pages/staff/AdminCatalogPages';
import {
  IngredientReceiptsPage,
  InventoryStocksPage,
} from './pages/staff/InventoryPages';
import {
  AdminUsersPage,
  AuditLogsPage,
  ManagerReviewsPage,
  SettingsPage,
} from './pages/staff/ManagerSystemPages';
import { getDefaultRouteForRole, isStaffRole } from './utils/format';

const FullScreenLoader: React.FC = () => (
  <div className="flex min-h-[60vh] items-center justify-center">
    <div className="flex items-center gap-3 rounded-full border border-cream-300 bg-cream-50 px-5 py-2.5 text-xs font-bold text-sage-800 shadow-soft">
      <span className="h-2.5 w-2.5 animate-ping rounded-full bg-gold-500" />
      Memuat sesi Mazaya...
    </div>
  </div>
);

const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const RequireRole: React.FC<{ roles: string[]; children: React.ReactElement }> = ({
  roles,
  children,
}) => {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  const roleLower = String(user.role).toLowerCase();
  const allowed = roleLower === 'manajer' || roles.map((r) => r.toLowerCase()).includes(roleLower);
  if (!allowed) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }
  return children;
};

const StaffIndexRedirect: React.FC = () => {
  const { user } = useAuth();
  if (!user || !isStaffRole(user.role)) return <Navigate to="/" replace />;
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
};

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <RestaurantProvider>
          <AuthProvider>
            <Routes>
              {/* Public & Customer Shell */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/pool" element={<SwimmingPoolPage />} />
                <Route path="/moments" element={<MomentsPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* Customer Authenticated Routes */}
                <Route
                  path="/reservasi"
                  element={
                    <RequireRole roles={['Customer', 'Manajer']}>
                      <ReservationsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/reservasi/baru"
                  element={
                    <RequireRole roles={['Customer', 'Manajer']}>
                      <NewReservationPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/reservasi/:id"
                  element={
                    <RequireRole roles={['Customer', 'Manajer']}>
                      <ReservationDetailPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/reservasi/:id/bayar"
                  element={
                    <RequireRole roles={['Customer', 'Manajer']}>
                      <PaymentPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/reservasi/:id/pesan-menu"
                  element={
                    <RequireRole roles={['Customer', 'Manajer']}>
                      <PreOrderMenuPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/reservasi/:id/struk"
                  element={
                    <RequireRole roles={['Customer', 'Manajer']}>
                      <ReceiptPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/notifikasi"
                  element={
                    <RequireAuth>
                      <NotificationsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/profil"
                  element={
                    <RequireAuth>
                      <ProfilePage />
                    </RequireAuth>
                  }
                />
              </Route>

              {/* Staff / Admin / Manajer / Petugas Inventaris Sidebar Shell */}
              <Route
                path="/staff"
                element={
                  <RequireRole roles={['Admin', 'Manajer', 'Petugas Inventaris']}>
                    <StaffLayout />
                  </RequireRole>
                }
              >
                <Route index element={<StaffIndexRedirect />} />
                <Route
                  path="dashboard"
                  element={
                    <RequireRole roles={['Manajer']}>
                      <ManagerDashboardPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="ulasan"
                  element={
                    <RequireRole roles={['Manajer']}>
                      <ManagerReviewsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="reservasi"
                  element={
                    <RequireRole roles={['Admin', 'Manajer']}>
                      <AdminReservationsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="pembayaran"
                  element={
                    <RequireRole roles={['Admin', 'Manajer']}>
                      <AdminPaymentsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="request-menu"
                  element={
                    <RequireRole roles={['Admin', 'Manajer']}>
                      <AdminMenuRequestsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="menu"
                  element={
                    <RequireRole roles={['Admin', 'Manajer']}>
                      <AdminMenusPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="promosi"
                  element={
                    <RequireRole roles={['Admin', 'Manajer']}>
                      <AdminPromotionsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="blok-meja"
                  element={
                    <RequireRole roles={['Admin', 'Manajer']}>
                      <AdminBlocksPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="stok"
                  element={
                    <RequireRole roles={['Petugas Inventaris', 'Admin', 'Manajer']}>
                      <InventoryStocksPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="bahan-masuk"
                  element={
                    <RequireRole roles={['Petugas Inventaris', 'Admin', 'Manajer']}>
                      <IngredientReceiptsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="pengguna"
                  element={
                    <RequireRole roles={['Manajer']}>
                      <AdminUsersPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="pengaturan"
                  element={
                    <RequireRole roles={['Manajer']}>
                      <SettingsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="audit-logs"
                  element={
                    <RequireRole roles={['Manajer']}>
                      <AuditLogsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="security-logs"
                  element={
                    <RequireRole roles={['Manajer']}>
                      <AuditLogsPage securityOnly />
                    </RequireRole>
                  }
                />
                <Route path="notifikasi" element={<NotificationsPage embedded />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </RestaurantProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
