import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GlowBorderCard } from '@/components/ui/glow-border-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PerspectiveGrid } from '@/components/ui/perspective-grid';
import { BrandLogo } from '@/components/layout/brand-logo';
import { useAuth } from '@/providers/auth-provider';
import { useBranding } from '@/providers/branding-provider';

export default function LoginPage() {
  const { user, login } = useAuth();
  const { branding } = useBranding();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? '/';
  if (user) return <Navigate to={from} replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen');
    } finally {
      setSubmitting(false);
    }
  };

  const c = branding.colors;
  const glow = [c.primary, c.accent, c.primary, c.accent, c.primary, c.accent, c.primary, c.accent, c.primary, c.accent];

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Hero */}
      <div className="relative hidden overflow-hidden border-r lg:block">
        <PerspectiveGrid className="absolute inset-0 !bg-background [--fade-stop:var(--background)] dark:[--fade-stop:var(--background)]" gridSize={36} fadeRadius={75} />
        <div className="pointer-events-none relative z-20 flex h-full flex-col justify-between p-12">
          <BrandLogo className="h-16 w-auto self-start" />
          <div className="max-w-lg">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
              <span className="size-2 rounded-full bg-brand" /> {branding.appName}
            </p>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
              {branding.tagline || branding.appName}
            </h1>
          </div>
          <p className="text-xs text-muted-foreground">{branding.footer.text || `© ${branding.companyName}`}</p>
        </div>
      </div>

      {/* Formular */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo className="h-20 w-auto" />
          </div>
          <GlowBorderCard width="100%" height="auto" aspectRatio="auto" borderRadius="1.25rem" gradientColors={glow} animationDuration={8} blurAmount="1.5em" borderWidth="0.4em" inset="-0.2em" className="!bg-card/90 shadow-xl">
            <form onSubmit={onSubmit} className="w-full space-y-5 p-4 sm:p-6" noValidate>
              <div className="space-y-1.5">
                <h2 className="text-2xl font-semibold tracking-tight">{branding.login.headline}</h2>
                {branding.login.subline && <p className="text-sm text-muted-foreground">{branding.login.subline}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="username">Benutzername</Label>
                <Input id="username" autoComplete="username" autoFocus value={username} onChange={(e) => setUsername(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Passwort</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? 'Passwort verbergen' : 'Passwort anzeigen'}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                  {error}
                </p>
              )}

              <Button type="submit" className="h-11 w-full gap-2 text-base" disabled={submitting || !username || !password}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
                Anmelden
              </Button>
            </form>
          </GlowBorderCard>
        </div>
      </div>
    </div>
  );
}
