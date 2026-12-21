import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { configureFormat } from '@/lib/format';
import { resolveBrandImage, type ResolvedImage } from '@/lib/branding-logo';
import type { Branding } from '@/types/api';
import { ThemeProvider, useTheme } from './theme-provider';

interface BrandingContextValue {
  branding: Branding;
  /** Kategoriale Diagrammfarben für den aktuell aktiven Modus. */
  chartColors: string[];
  /** Großes Logo für den aktiven Modus. */
  logo: ResolvedImage;
  /** Navigations-Icon für den aktiven Modus. */
  icon: ResolvedImage;
  refresh: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue | null>(null);

export const FALLBACK_BRANDING: Branding = {
  companyName: 'Wish2Dev',
  appName: 'AI Gateway',
  tagline: '',
  logo: { light: null, dark: null, darkInvert: false, icon: null, iconDark: null, iconDarkInvert: false },
  favicon: null,
  colors: {
    primary: '#43c6ff',
    primaryForeground: '#04131c',
    accent: '#7c5cff',
    success: '#16a34a',
    warning: '#f59e0b',
    danger: '#ef4444',
    chart: ['#1f9fd8', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#6a4ce2'],
    chartDark: ['#2fa8e0', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#9887ef'],
  },
  theme: { defaultMode: 'system', radius: '0.875rem', fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif' },
  locale: 'de-DE',
  currency: 'USD',
  login: { headline: 'Willkommen', subline: '' },
  footer: { text: '', links: [] },
};

function applyBranding(b: Branding, mode: 'light' | 'dark') {
  const root = document.documentElement.style;
  root.setProperty('--brand', b.colors.primary);
  root.setProperty('--brand-foreground', b.colors.primaryForeground);
  root.setProperty('--accent-brand', b.colors.accent);
  root.setProperty('--success', b.colors.success);
  root.setProperty('--warning', b.colors.warning);
  root.setProperty('--danger', b.colors.danger);
  root.setProperty('--radius', b.theme.radius);
  root.setProperty('--font-sans', b.theme.fontFamily);
  const chart = mode === 'dark' ? b.colors.chartDark : b.colors.chart;
  chart.forEach((c, i) => root.setProperty(`--chart-${i + 1}`, c));

  document.title = `${b.appName} · ${b.companyName}`;
  if (b.favicon) {
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = b.favicon;
  }
  document.documentElement.lang = b.locale.split('-')[0] ?? 'de';
  configureFormat({ locale: b.locale, currency: b.currency });
}

function BrandingApplier({ branding, children, refresh }: { branding: Branding; children: ReactNode; refresh: () => Promise<void> }) {
  const { resolved } = useTheme();
  useEffect(() => applyBranding(branding, resolved), [branding, resolved]);
  const chartColors = resolved === 'dark' ? branding.colors.chartDark : branding.colors.chart;
  const logo = resolveBrandImage(branding.logo, 'full', resolved);
  const icon = resolveBrandImage(branding.logo, 'icon', resolved);
  return (
    <BrandingContext.Provider value={{ branding, chartColors, logo, icon, refresh }}>{children}</BrandingContext.Provider>
  );
}

export function BrandingProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // Branding wird regelmäßig neu geladen, damit Änderungen an branding.json ohne Reload greifen.
  const { data, isPending } = useQuery({
    queryKey: ['branding'],
    queryFn: () => api.get<Branding>('/branding'),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });

  if (isPending) {
    return <div className="min-h-screen bg-background" />;
  }

  const branding = data ?? FALLBACK_BRANDING;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['branding'] });

  return (
    <ThemeProvider defaultMode={branding.theme.defaultMode}>
      <BrandingApplier branding={branding} refresh={refresh}>
        {children}
      </BrandingApplier>
    </ThemeProvider>
  );
}

export function useBranding() {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error('useBranding muss innerhalb von BrandingProvider verwendet werden');
  return ctx;
}
