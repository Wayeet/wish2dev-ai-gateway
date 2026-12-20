import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Pencil, ShieldCheck, Trash2, UserPlus, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { Checkbox } from '@/components/animate-ui/components/radix/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/animate-ui/components/radix/dialog';
import { Switch } from '@/components/animate-ui/components/radix/switch';
import { DataTable, type Column } from '@/components/common/data-table';
import { PageHeader, Section } from '@/components/common/page-header';
import { ErrorState, PageSkeleton } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import type { DashboardUser, Permission, PermissionInfo, Role } from '@/types/api';

const DEFAULT_PERMISSIONS: Permission[] = ['dashboard.view', 'usage.view', 'models.view'];

export default function UsersPage() {
  const { user: me, permissionCatalog } = useAuth();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<{ open: boolean; user: DashboardUser | null }>({ open: false, user: null });
  const [deleting, setDeleting] = useState<DashboardUser | null>(null);

  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get<{ users: DashboardUser[] }>('/users'),
  });

  const remove = useMutation({
    mutationFn: (u: DashboardUser) => api.delete(`/users/${u.id}`),
    onSuccess: (_d, u) => {
      toast.success(`Benutzer „${u.displayName}“ gelöscht`);
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Löschen fehlgeschlagen'),
  });

  const labelFor = useMemo(() => new Map(permissionCatalog.map((p) => [p.key, p.label])), [permissionCatalog]);

  const header = (
    <PageHeader
      title="Benutzerverwaltung"
      description="Lege Benutzer für das Dashboard an und entscheide pro Person, welche Funktionen sie sehen und bearbeiten darf. Administratoren haben immer vollen Zugriff."
      actions={
        <Button className="gap-2 rounded-full" onClick={() => setEditing({ open: true, user: null })}>
          <UserPlus className="size-4" /> Benutzer anlegen
        </Button>
      }
    />
  );

  if (isPending) return <div className="space-y-6">{header}<PageSkeleton /></div>;
  if (error || !data) return <div className="space-y-6">{header}<ErrorState error={error} onRetry={() => refetch()} /></div>;

  const columns: Column<DashboardUser>[] = [
    {
      key: 'name',
      header: 'Benutzer',
      sortValue: (u) => u.displayName,
      cell: (u) => (
        <div className="flex min-w-52 items-center gap-3">
          <span className={cn('grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold', u.role === 'admin' ? 'bg-brand text-brand-foreground' : 'bg-muted text-muted-foreground')}>
            {u.displayName.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="font-medium">
              {u.displayName}
              {u.id === me?.id && <span className="ml-2 text-xs font-normal text-muted-foreground">(du)</span>}
            </p>
            <p className="text-xs text-muted-foreground">@{u.username}{u.email ? ` · ${u.email}` : ''}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Rolle',
      sortValue: (u) => u.role,
      cell: (u) =>
        u.role === 'admin' ? (
          <Badge className="gap-1 bg-brand/15 text-foreground hover:bg-brand/15"><ShieldCheck className="size-3 text-brand" /> Administrator</Badge>
        ) : (
          <Badge variant="secondary" className="gap-1"><UserRound className="size-3" /> Benutzer</Badge>
        ),
    },
    {
      key: 'permissions',
      header: 'Freigeschaltete Funktionen',
      cell: (u) =>
        u.role === 'admin' ? (
          <span className="text-sm text-muted-foreground">Alle Funktionen</span>
        ) : u.permissions.length === 0 ? (
          <span className="text-sm text-muted-foreground">Keine</span>
        ) : (
          <div className="flex max-w-md flex-wrap gap-1">
            {u.permissions.map((p) => <Badge key={p} variant="outline" className="font-normal">{labelFor.get(p) ?? p}</Badge>)}
          </div>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (u) => (u.active ? 1 : 0),
      cell: (u) => (
        <span className={cn('inline-flex items-center gap-1.5 text-sm', u.active ? 'text-success' : 'text-muted-foreground')}>
          <span className={cn('size-2 rounded-full', u.active ? 'bg-success' : 'bg-muted-foreground')} />
          {u.active ? 'Aktiv' : 'Deaktiviert'}
        </span>
      ),
    },
    { key: 'login', header: 'Letzte Anmeldung', sortValue: (u) => u.lastLoginAt, cell: (u) => <span className="text-sm text-muted-foreground">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'nie'}</span> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      cell: (u) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" aria-label={`${u.displayName} bearbeiten`} onClick={() => setEditing({ open: true, user: u })}>
            <Pencil className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" aria-label={`${u.displayName} löschen`} disabled={u.id === me?.id} onClick={() => setDeleting(u)}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {header}
      <Section title="Benutzer" description={`${data.users.length} Benutzer · ${data.users.filter((u) => u.role === 'admin').length} Administratoren`}>
        <DataTable rows={data.users} columns={columns} rowKey={(u) => u.id} searchText={(u) => `${u.displayName} ${u.username} ${u.email ?? ''}`} searchPlaceholder="Benutzer suchen …" />
      </Section>

      <UserDialog open={editing.open} user={editing.user} catalog={permissionCatalog} isSelf={editing.user?.id === me?.id} onOpenChange={(open) => setEditing((e) => ({ ...e, open }))} />

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Benutzer löschen?</DialogTitle>
            <DialogDescription>„{deleting?.displayName}“ (@{deleting?.username}) wird dauerhaft gelöscht und sofort abgemeldet. Alternativ kannst du den Benutzer nur deaktivieren.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeleting(null)}>Abbrechen</Button>
            <Button variant="destructive" className="gap-2" disabled={remove.isPending} onClick={() => deleting && remove.mutate(deleting)}>
              {remove.isPending && <Loader2 className="size-4 animate-spin" />} Löschen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function UserDialog({ open, user, catalog, isSelf, onOpenChange }: { open: boolean; user: DashboardUser | null; catalog: PermissionInfo[]; isSelf: boolean; onOpenChange: (o: boolean) => void }) {
  const queryClient = useQueryClient();
  const { reload } = useAuth();
  const isNew = !user;
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('user');
  const [active, setActive] = useState(true);
  const [permissions, setPermissions] = useState<Permission[]>(DEFAULT_PERMISSIONS);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setUsername(user?.username ?? '');
    setDisplayName(user?.displayName ?? '');
    setEmail(user?.email ?? '');
    setPassword('');
    setRole(user?.role ?? 'user');
    setActive(user?.active ?? true);
    setPermissions(user ? user.permissions : DEFAULT_PERMISSIONS);
  }, [open, user]);

  const groups = useMemo(() => {
    const map = new Map<string, PermissionInfo[]>();
    for (const p of catalog) map.set(p.group, [...(map.get(p.group) ?? []), p]);
    return [...map.entries()];
  }, [catalog]);

  const save = useMutation({
    mutationFn: () => {
      const body = {
        displayName: displayName.trim() || undefined,
        email: email.trim(),
        role,
        permissions,
        ...(isNew ? { username: username.trim(), password } : { active, ...(password ? { password } : {}) }),
      };
      return isNew ? api.post('/users', body) : api.put(`/users/${user!.id}`, body);
    },
    onSuccess: async () => {
      toast.success(isNew ? 'Benutzer angelegt' : 'Änderungen gespeichert');
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      if (isSelf) await reload();
      onOpenChange(false);
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen'),
  });

  const togglePermission = (p: Permission, on: boolean) => {
    setPermissions((list) => {
      let next = on ? [...new Set([...list, p])] : list.filter((x) => x !== p);
      // Bearbeiten setzt Ansehen voraus.
      if (on && p === 'spending.edit') next = [...new Set([...next, 'spending.view' as Permission])];
      if (on && p === 'guardrails.edit') next = [...new Set([...next, 'guardrails.view' as Permission])];
      if (!on && p === 'spending.view') next = next.filter((x) => x !== 'spending.edit');
      if (!on && p === 'guardrails.view') next = next.filter((x) => x !== 'guardrails.edit');
      return next;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Benutzer anlegen' : `${user?.displayName} bearbeiten`}</DialogTitle>
          <DialogDescription>{isNew ? 'Der Benutzer meldet sich mit Benutzername und Passwort am Dashboard an.' : `@${user?.username}`}</DialogDescription>
        </DialogHeader>

        <form
          id="user-form"
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            setFormError(null);
            save.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {isNew && (
              <div className="space-y-2">
                <Label htmlFor="u-username">Benutzername</Label>
                <Input id="u-username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" required minLength={3} />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="u-name">Anzeigename</Label>
              <Input id="u-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={username || 'Max Mustermann'} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-email">E-Mail (optional)</Label>
              <Input id="u-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-password">{isNew ? 'Passwort' : 'Neues Passwort (optional)'}</Label>
              <Input id="u-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required={isNew} minLength={8} placeholder="mind. 8 Zeichen" />
            </div>
            <div className="space-y-2">
              <Label>Rolle</Label>
              <Select value={role} onValueChange={(v) => setRole(v as Role)} disabled={isSelf}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">Benutzer – nur freigeschaltete Funktionen</SelectItem>
                  <SelectItem value="admin">Administrator – voller Zugriff</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {!isNew && (
              <div className="flex items-center justify-between gap-3 rounded-xl border p-3 sm:mt-7">
                <Label htmlFor="u-active" className="font-normal">Konto aktiv</Label>
                <Switch id="u-active" checked={active} onCheckedChange={setActive} disabled={isSelf} />
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium">Funktionen</p>
              <p className="text-xs text-muted-foreground">
                {role === 'admin' ? 'Administratoren haben automatisch Zugriff auf alle Funktionen und die Benutzerverwaltung. Das Branding steuert BRANDING_USERS in der .env.' : 'Wähle aus, welche Bereiche dieser Benutzer sehen oder bearbeiten darf.'}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {groups.map(([group, perms]) => (
                <fieldset key={group} className={cn('rounded-xl border p-3', role === 'admin' && 'opacity-60')} disabled={role === 'admin'}>
                  <legend className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{group}</legend>
                  <div className="space-y-2.5">
                    {perms.map((p) => {
                      const id = `perm-${p.key}`;
                      const checked = role === 'admin' || permissions.includes(p.key);
                      return (
                        <div key={p.key} className="flex items-start gap-2.5">
                          <Checkbox id={id} checked={checked} disabled={role === 'admin'} onCheckedChange={(v) => togglePermission(p.key, v === true)} className="mt-0.5" />
                          <label htmlFor={id} className="cursor-pointer">
                            <span className="block text-sm font-medium leading-tight">{p.label}</span>
                            <span className="block text-xs text-muted-foreground">{p.description}</span>
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          </div>

          {formError && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{formError}</p>}
        </form>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Abbrechen</Button>
          <Button type="submit" form="user-form" className="gap-2" disabled={save.isPending}>
            {save.isPending && <Loader2 className="size-4 animate-spin" />}
            {isNew ? 'Anlegen' : 'Speichern'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
