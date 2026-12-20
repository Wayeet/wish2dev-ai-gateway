import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader, Section } from '@/components/common/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useAuth } from '@/providers/auth-provider';

export default function ProfilePage() {
  const { user, permissionCatalog, isAdmin, reload } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');

  const saveProfile = useMutation({
    mutationFn: () => api.put('/auth/me', { displayName, email }),
    onSuccess: async () => {
      toast.success('Profil gespeichert');
      await reload();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Speichern fehlgeschlagen'),
  });

  const changePassword = useMutation({
    mutationFn: () => api.post('/auth/me/password', { currentPassword: current, newPassword: next }),
    onSuccess: () => {
      toast.success('Passwort geändert. Andere Sitzungen wurden abgemeldet.');
      setCurrent('');
      setNext('');
      setConfirm('');
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Ändern fehlgeschlagen'),
  });

  const onPassword = (e: FormEvent) => {
    e.preventDefault();
    if (next !== confirm) return toast.error('Die neuen Passwörter stimmen nicht überein');
    changePassword.mutate();
  };

  if (!user) return null;
  const perms = isAdmin ? permissionCatalog : permissionCatalog.filter((p) => user.effectivePermissions.includes(p.key));

  return (
    <div className="space-y-6">
      <PageHeader title="Mein Profil" description={`@${user.username} · ${isAdmin ? 'Administrator' : 'Benutzer'} · zuletzt angemeldet ${formatDateTime(user.lastLoginAt)}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Persönliche Daten">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); saveProfile.mutate(); }}>
            <div className="space-y-2">
              <Label htmlFor="p-name">Anzeigename</Label>
              <Input id="p-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-email">E-Mail</Label>
              <Input id="p-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <Button type="submit" className="gap-2" disabled={saveProfile.isPending}>
              {saveProfile.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Speichern
            </Button>
          </form>
        </Section>

        <Section title="Passwort ändern">
          <form className="space-y-4" onSubmit={onPassword}>
            <div className="space-y-2">
              <Label htmlFor="p-current">Aktuelles Passwort</Label>
              <Input id="p-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="p-new">Neues Passwort</Label>
                <Input id="p-new" type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="p-confirm">Wiederholen</Label>
                <Input id="p-confirm" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              </div>
            </div>
            <Button type="submit" variant="outline" className="gap-2" disabled={changePassword.isPending}>
              {changePassword.isPending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />} Passwort ändern
            </Button>
          </form>
        </Section>

        <Section title="Meine Berechtigungen" className="lg:col-span-2">
          <div className="flex flex-wrap gap-2">
            {perms.length === 0 ? <p className="text-sm text-muted-foreground">Keine Funktionen freigeschaltet.</p> : perms.map((p) => <Badge key={p.key} variant="secondary" className="font-normal">{p.label}</Badge>)}
            {isAdmin && <Badge className="bg-brand/15 text-foreground">Benutzerverwaltung &amp; Branding</Badge>}
          </div>
        </Section>
      </div>
    </div>
  );
}
