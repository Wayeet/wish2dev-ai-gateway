import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PageSkeleton } from '@/components/common/states';
import { AppShell } from '@/components/layout/app-shell';
import { HomeRedirect, RequireAdmin, RequireAuth, RequireBrandingAccess, RequirePermission } from '@/components/layout/route-guards';
import LoginPage from '@/pages/login-page';

const DashboardPage = lazy(() => import('@/pages/dashboard-page'));
const UsagePage = lazy(() => import('@/pages/usage-page'));
const SpendingPage = lazy(() => import('@/pages/spending-page'));
const GuardrailsPage = lazy(() => import('@/pages/guardrails-page'));
const ModelsPage = lazy(() => import('@/pages/models-page'));
const UsersPage = lazy(() => import('@/pages/admin/users-page'));
const BrandingPage = lazy(() => import('@/pages/admin/branding-page'));
const ProfilePage = lazy(() => import('@/pages/profile-page'));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route
            index
            element={
              <HomeRedirect>
                <Lazy>
                  <DashboardPage />
                </Lazy>
              </HomeRedirect>
            }
          />
          <Route path="usage" element={<Guarded permission="usage.view"><UsagePage /></Guarded>} />
          <Route path="spending" element={<Guarded permission="spending.view"><SpendingPage /></Guarded>} />
          <Route path="guardrails" element={<Guarded permission="guardrails.view"><GuardrailsPage /></Guarded>} />
          <Route path="models" element={<Guarded permission="models.view"><ModelsPage /></Guarded>} />
          <Route path="profile" element={<Lazy><ProfilePage /></Lazy>} />
          <Route path="admin/users" element={<RequireAdmin><Lazy><UsersPage /></Lazy></RequireAdmin>} />
          <Route path="admin/branding" element={<RequireBrandingAccess><Lazy><BrandingPage /></Lazy></RequireBrandingAccess>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageSkeleton />}>{children}</Suspense>;
}

function Guarded({ permission, children }: { permission: Parameters<typeof RequirePermission>[0]['permission']; children: React.ReactNode }) {
  return (
    <RequirePermission permission={permission}>
      <Lazy>{children}</Lazy>
    </RequirePermission>
  );
}
