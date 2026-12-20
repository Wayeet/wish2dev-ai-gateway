import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { EmptyState } from '@/components/common/states';
import { useAuth } from '@/providers/auth-provider';
import type { Permission } from '@/types/api';
import { NAV_ENTRIES } from './app-shell';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <div className="min-h-screen" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

function NoAccess() {
  return (
    <EmptyState
      icon={<ShieldOff className="size-6" />}
      title="Kein Zugriff"
      description="Für diesen Bereich fehlt dir die Berechtigung. Wende dich an einen Administrator, falls du Zugriff benötigst."
    />
  );
}

export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can } = useAuth();
  return can(permission) ? <>{children}</> : <NoAccess />;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  return isAdmin ? <>{children}</> : <NoAccess />;
}

export function RequireBrandingAccess({ children }: { children: ReactNode }) {
  const { canManageBranding } = useAuth();
  return canManageBranding ? <>{children}</> : <NoAccess />;
}

/** Startseite: Dashboard, oder – ohne Dashboard-Recht – die erste freigegebene Seite. */
export function HomeRedirect({ children }: { children: ReactNode }) {
  const { can } = useAuth();
  if (can('dashboard.view')) return <>{children}</>;
  const first = NAV_ENTRIES.find((n) => can(n.permission));
  if (first) return <Navigate to={first.to} replace />;
  return (
    <EmptyState
      icon={<ShieldOff className="size-6" />}
      title="Noch keine Bereiche freigeschaltet"
      description="Dein Konto hat aktuell keine Berechtigungen. Ein Administrator kann dir in der Benutzerverwaltung Funktionen freischalten."
    />
  );
}
