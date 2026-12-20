import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, setUnauthorizedHandler } from '@/lib/api';
import type { DashboardUser, Permission, PermissionInfo } from '@/types/api';

interface MeResponse {
  user: DashboardUser;
  permissionCatalog: PermissionInfo[];
}

interface AuthContextValue {
  user: DashboardUser | null;
  permissionCatalog: PermissionInfo[];
  isLoading: boolean;
  isAdmin: boolean;
  canManageBranding: boolean;
  can: (...permissions: Permission[]) => boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isPending } = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api.get<MeResponse>('/auth/me');
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    retry: false,
    // Rechte regelmäßig aktualisieren, damit Änderungen durch Admins zeitnah greifen.
    refetchInterval: 60_000,
  });

  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.setQueryData(['me'], null);
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  const user = data?.user ?? null;

  const can = useCallback(
    (...permissions: Permission[]) =>
      !!user && (user.role === 'admin' || permissions.some((p) => user.effectivePermissions.includes(p))),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      permissionCatalog: data?.permissionCatalog ?? [],
      isLoading: isPending,
      isAdmin: user?.role === 'admin',
      canManageBranding: !!user?.canManageBranding,
      can,
      login: async (username, password) => {
        await api.post('/auth/login', { username, password });
        // Daten eines evtl. vorherigen Benutzers verwerfen – Branding und die aktive me-Query behalten.
        queryClient.removeQueries({ predicate: (q) => !['branding', 'me'].includes(String(q.queryKey[0])) });
        queryClient.setQueryData(['me'], await api.get<MeResponse>('/auth/me'));
      },
      logout: async () => {
        await api.post('/auth/logout').catch(() => undefined);
        queryClient.setQueryData(['me'], null);
        queryClient.removeQueries({ predicate: (q) => !['branding', 'me'].includes(String(q.queryKey[0])) });
      },
      reload: async () => {
        await queryClient.invalidateQueries({ queryKey: ['me'] });
      },
    }),
    [user, data?.permissionCatalog, isPending, can, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth muss innerhalb von AuthProvider verwendet werden');
  return ctx;
}
