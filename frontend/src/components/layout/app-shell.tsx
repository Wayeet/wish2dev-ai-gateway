import { useMemo } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  UserCog,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu';
import { Button } from '@/components/ui/button';
import { SpotlightNavbar, type SpotlightNavItem } from '@/components/ui/spotlight-navbar';
import { useAuth } from '@/providers/auth-provider';
import { useBranding } from '@/providers/branding-provider';
import { useTheme, type ThemeMode } from '@/providers/theme-provider';
import type { Permission } from '@/types/api';
import { BrandLogo } from './brand-logo';

interface NavEntry extends SpotlightNavItem {
  permission: Permission;
}

const NAV: NavEntry[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard className="size-4" />, permission: 'dashboard.view' },
  { to: '/usage', label: 'Nutzung', icon: <BarChart3 className="size-4" />, permission: 'usage.view' },
  { to: '/spending', label: 'Ausgaben', icon: <Wallet className="size-4" />, permission: 'spending.view' },
  { to: '/guardrails', label: 'Guardrails', icon: <ShieldCheck className="size-4" />, permission: 'guardrails.view' },
  { to: '/models', label: 'Modelle', icon: <Boxes className="size-4" />, permission: 'models.view' },
];

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Hell', icon: <Sun className="size-4" /> },
  { value: 'dark', label: 'Dunkel', icon: <Moon className="size-4" /> },
  { value: 'system', label: 'System', icon: <Monitor className="size-4" /> },
];

export function AppShell() {
  const { user, can, isAdmin, canManageBranding, logout } = useAuth();
  const { branding } = useBranding();
  const { mode, resolved, setMode } = useTheme();
  const navigate = useNavigate();

  const items = useMemo(() => NAV.filter((n) => can(n.permission)), [can]);

  return (
    <div className="relative min-h-screen">
      {/* dezenter Marken-Glow im Hintergrund */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[420px] opacity-70"
        style={{ background: 'radial-gradient(60% 100% at 50% 0%, var(--surface-glow), transparent 70%)' }}
      />

      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 md:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-3" aria-label="Startseite">
            <BrandLogo variant="icon" className="h-8 w-8" />
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-sm font-semibold">{branding.companyName}</span>
              <span className="text-xs text-muted-foreground">{branding.appName}</span>
            </span>
          </Link>

          <div className="hidden flex-1 justify-center lg:flex">
            {items.length > 0 && <SpotlightNavbar items={items} />}
          </div>

          <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
            {/* Mobile Navigation */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Navigation öffnen">
                  <Menu className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {items.map((item) => (
                  <DropdownMenuItem key={item.to} className="gap-2" onSelect={() => navigate(item.to)}>
                    {item.icon}
                    {item.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Darstellung wählen">
                  {resolved === 'dark' ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuLabel>Darstellung</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={mode} onValueChange={(v) => setMode(v as ThemeMode)}>
                  {THEME_OPTIONS.map((o) => (
                    <DropdownMenuRadioItem key={o.value} value={o.value} className="gap-2">
                      {o.icon}
                      {o.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2 rounded-full pl-1.5 pr-3" aria-label="Benutzermenü">
                  <span className="grid size-7 place-items-center rounded-full bg-brand text-xs font-semibold text-brand-foreground">
                    {(user?.displayName ?? '?').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-32 truncate text-sm md:inline">{user?.displayName}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <p className="font-medium">{user?.displayName}</p>
                  <p className="text-xs text-muted-foreground">
                    @{user?.username} · {isAdmin ? 'Administrator' : 'Benutzer'}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="gap-2" onSelect={() => navigate('/profile')}>
                  <UserRound className="size-4" /> Mein Profil
                </DropdownMenuItem>
                {(isAdmin || canManageBranding) && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs text-muted-foreground">Administration</DropdownMenuLabel>
                    {isAdmin && (
                      <DropdownMenuItem className="gap-2" onSelect={() => navigate('/admin/users')}>
                        <Users className="size-4" /> Benutzerverwaltung
                      </DropdownMenuItem>
                    )}
                    {canManageBranding && (
                      <DropdownMenuItem className="gap-2" onSelect={() => navigate('/admin/branding')}>
                        <Palette className="size-4" /> Branding
                      </DropdownMenuItem>
                    )}
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void logout()} className="gap-2 text-danger focus:text-danger">
                  <LogOut className="size-4" /> Abmelden
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-6 md:py-8">
        <Outlet />
      </main>

      <footer className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 pb-8 text-xs text-muted-foreground md:px-6">
        <span>{branding.footer.text || `© ${branding.companyName}`}</span>
        <span className="flex flex-wrap gap-4">
          {branding.footer.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="hover:text-foreground">
              {l.label}
            </a>
          ))}
          {isAdmin && (
            <Link to="/admin/users" className="inline-flex items-center gap-1 hover:text-foreground">
              <UserCog className="size-3.5" /> Administration
            </Link>
          )}
        </span>
      </footer>
    </div>
  );
}

export const NAV_ENTRIES = NAV;
