import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { Globe2, Info, KeyRound, Search, Settings2, ShieldCheck, ShieldPlus, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/animate-ui/components/radix/dialog';
import { Switch } from '@/components/animate-ui/components/radix/switch';
import { Tabs, TabsContent, TabsContents, TabsList, TabsTrigger } from '@/components/animate-ui/components/radix/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/animate-ui/components/radix/tooltip';
import { DataTable, type Column } from '@/components/common/data-table';
import { KpiCard } from '@/components/common/kpi-card';
import { PageHeader, Section } from '@/components/common/page-header';
import { EmptyState, ErrorState, PageSkeleton, WarningsBanner } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import type { GuardrailsResponse, GuardrailTarget, GuardrailView } from '@/types/api';

const MODE_LABEL: Record<string, string> = {
  pre_call: 'Vor dem Aufruf',
  post_call: 'Nach dem Aufruf',
  during_call: 'Während des Aufrufs',
  logging_only: 'Nur Logging',
  pre_mcp_call: 'Vor MCP-Aufruf',
  during_mcp_call: 'Während MCP-Aufruf',
};

function useToggleGuardrail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { guardrailName: string; target: GuardrailTarget; assigned: boolean }) =>
      api.post('/guardrails/toggle', { guardrailName: v.guardrailName, targetType: v.target.type, targetId: v.target.id, assigned: v.assigned }),
    // Optimistisch aktualisieren, damit der Schalter sofort reagiert.
    onMutate: async (v) => {
      await queryClient.cancelQueries({ queryKey: ['guardrails'] });
      const previous = queryClient.getQueryData<GuardrailsResponse>(['guardrails']);
      if (previous) {
        queryClient.setQueryData<GuardrailsResponse>(['guardrails'], {
          ...previous,
          targets: previous.targets.map((t) =>
            t.type === v.target.type && t.id === v.target.id
              ? { ...t, guardrails: v.assigned ? [...new Set([...t.guardrails, v.guardrailName])] : t.guardrails.filter((g) => g !== v.guardrailName) }
              : t,
          ),
        });
      }
      return { previous };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(['guardrails'], ctx.previous);
      toast.error(e instanceof Error ? e.message : 'Zuweisung fehlgeschlagen');
    },
    onSuccess: (_d, v) => toast.success(`„${v.guardrailName}“ ${v.assigned ? 'zugewiesen an' : 'entfernt von'} ${v.target.name}`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['guardrails'] }),
  });
}

export default function GuardrailsPage() {
  const { can } = useAuth();
  const canEdit = can('guardrails.edit');
  const [manage, setManage] = useState<GuardrailView | null>(null);
  const toggle = useToggleGuardrail();

  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['guardrails'],
    queryFn: () => api.get<GuardrailsResponse>('/guardrails'),
  });

  const counts = useMemo(() => {
    const result = new Map<string, { teams: number; keys: number }>();
    for (const t of data?.targets ?? [])
      for (const g of t.guardrails) {
        const c = result.get(g) ?? { teams: 0, keys: 0 };
        if (t.type === 'team') c.teams++;
        else c.keys++;
        result.set(g, c);
      }
    return result;
  }, [data]);

  const header = (
    <PageHeader
      title="Guardrails"
      description="Die im Inference Backend eingerichteten Schutzmechanismen. Hier weist du sie Teams und API-Keys zu oder entfernst sie – angelegt und konfiguriert werden Guardrails im Inference Backend."
    />
  );

  if (isPending) return <div className="space-y-6">{header}<PageSkeleton /></div>;
  if (error || !data) return <div className="space-y-6">{header}<ErrorState error={error} onRetry={() => refetch()} /></div>;

  const targetsWithGuardrails = data.targets.filter((t) => t.guardrails.length > 0);
  const live = manage ? data.guardrails.find((g) => g.name === manage.name) ?? manage : null;

  const targetColumns: Column<GuardrailTarget>[] = [
    {
      key: 'name',
      header: 'Team / API-Key',
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex min-w-48 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            {r.type === 'team' ? <UsersRound className="size-4" /> : <KeyRound className="size-4" />}
          </span>
          <div>
            <p className="font-medium">{r.name}</p>
            <p className="text-xs text-muted-foreground">{r.type === 'team' ? 'Team' : 'API-Key'}{r.subtitle ? ` · ${r.subtitle}` : ''}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'guardrails',
      header: 'Zugewiesene Guardrails',
      sortValue: (r) => r.guardrails.length,
      cell: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {data.guardrails.map((g) => {
            const active = r.guardrails.includes(g.name);
            return (
              <button
                key={g.name}
                type="button"
                disabled={!canEdit || toggle.isPending}
                onClick={() => toggle.mutate({ guardrailName: g.name, target: r, assigned: !active })}
                aria-pressed={active}
                title={canEdit ? (active ? 'Klicken zum Entfernen' : 'Klicken zum Zuweisen') : undefined}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs transition',
                  active ? 'border-brand/50 bg-brand/15 text-foreground' : 'border-dashed text-muted-foreground',
                  canEdit && 'hover:border-brand',
                  !canEdit && !active && 'hidden',
                )}
              >
                {active && <ShieldCheck className="size-3 text-brand" />}
                {g.name}
              </button>
            );
          })}
          {!canEdit && r.guardrails.length === 0 && <span className="text-xs text-muted-foreground">–</span>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {header}
      <WarningsBanner warnings={data.warnings} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard highlight label="Guardrails im Inference Backend" value={data.guardrails.length} format={(v) => formatNumber(v)} icon={<ShieldCheck />} />
        <KpiCard label="Global aktiv" value={data.guardrails.filter((g) => g.defaultOn).length} format={(v) => formatNumber(v)} icon={<Globe2 />} hint="gelten für alle Anfragen" />
        <KpiCard label="Teams mit Guardrails" value={targetsWithGuardrails.filter((t) => t.type === 'team').length} format={(v) => formatNumber(v)} icon={<UsersRound />} hint={`von ${data.targets.filter((t) => t.type === 'team').length} Teams`} />
        <KpiCard label="Keys mit Guardrails" value={targetsWithGuardrails.filter((t) => t.type === 'key').length} format={(v) => formatNumber(v)} icon={<KeyRound />} hint={`von ${data.targets.filter((t) => t.type === 'key').length} Keys`} />
      </div>

      {data.guardrails.length === 0 ? (
        <EmptyState icon={<ShieldPlus className="size-6" />} title="Keine Guardrails vorhanden" description="Im Inference Backend sind noch keine Guardrails eingerichtet. Sie werden dort von einem Administrator angelegt und erscheinen dann hier." />
      ) : (
        <Tabs defaultValue="guardrails">
          <TabsList className="h-10 bg-card shadow-sm ring-1 ring-border">
            <TabsTrigger value="guardrails" className="px-3">Guardrails</TabsTrigger>
            <TabsTrigger value="targets" className="px-3">Nach Team &amp; Key</TabsTrigger>
          </TabsList>
          <TabsContents className="mt-4">
            <TabsContent value="guardrails">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.guardrails.map((g, idx) => {
                  const c = counts.get(g.name) ?? { teams: 0, keys: 0 };
                  return (
                    <motion.article
                      key={g.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md"
                    >
                      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-brand/10 blur-2xl transition group-hover:bg-brand/20" />
                      <div className="flex items-start justify-between gap-3">
                        <span className="grid size-10 place-items-center rounded-xl bg-accent text-brand">
                          <ShieldCheck className="size-5" />
                        </span>
                        <div className="flex flex-wrap justify-end gap-1">
                          {g.defaultOn && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge className="gap-1 bg-success/15 text-success hover:bg-success/15"><Globe2 className="size-3" /> Immer aktiv</Badge>
                              </TooltipTrigger>
                              <TooltipContent>Dieses Guardrail ist im Inference Backend für alle Anfragen aktiviert.</TooltipContent>
                            </Tooltip>
                          )}
                          {g.location && <Badge variant="outline" className="font-normal">{g.location === 'db' ? 'Datenbank' : 'Config'}</Badge>}
                        </div>
                      </div>
                      <h3 className="mt-4 font-semibold tracking-tight">{g.name}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{g.provider ?? 'Unbekannter Anbieter'}</p>
                      <p className="mt-3 line-clamp-3 flex-1 text-sm text-muted-foreground">{g.description ?? 'Keine Beschreibung hinterlegt.'}</p>
                      <div className="mt-4 flex flex-wrap gap-1">
                        {g.mode.map((m) => (
                          <Badge key={m} variant="secondary" className="font-normal">{MODE_LABEL[m] ?? m}</Badge>
                        ))}
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t pt-4">
                        <div className="flex gap-4 text-sm">
                          <span className="flex items-center gap-1.5" title="Zugewiesene Teams"><UsersRound className="size-4 text-muted-foreground" /><span className="tabular">{c.teams}</span></span>
                          <span className="flex items-center gap-1.5" title="Zugewiesene API-Keys"><KeyRound className="size-4 text-muted-foreground" /><span className="tabular">{c.keys}</span></span>
                        </div>
                        <Button variant={canEdit ? 'default' : 'outline'} size="sm" className="gap-1.5" onClick={() => setManage(g)}>
                          <Settings2 className="size-3.5" /> {canEdit ? 'Zuweisen' : 'Zuweisungen'}
                        </Button>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </TabsContent>
            <TabsContent value="targets">
              <Section title="Zuweisungen nach Team & Key" description={canEdit ? 'Klicke auf ein Guardrail, um es zuzuweisen oder zu entfernen.' : undefined}>
                <DataTable rows={data.targets} columns={targetColumns} rowKey={(r) => `${r.type}-${r.id}`} searchText={(r) => `${r.name} ${r.subtitle ?? ''} ${r.guardrails.join(' ')}`} initialSort={{ key: 'guardrails', dir: 'desc' }} />
              </Section>
            </TabsContent>
          </TabsContents>
        </Tabs>
      )}

      <AssignDialog guardrail={live} targets={data.targets} canEdit={canEdit} onClose={() => setManage(null)} onToggle={(target, assigned) => live && toggle.mutate({ guardrailName: live.name, target, assigned })} pending={toggle.isPending} />
    </div>
  );
}

function AssignDialog({ guardrail, targets, canEdit, onClose, onToggle, pending }: { guardrail: GuardrailView | null; targets: GuardrailTarget[]; canEdit: boolean; onClose: () => void; onToggle: (t: GuardrailTarget, assigned: boolean) => void; pending: boolean }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const filtered = targets.filter((t) => !q || `${t.name} ${t.subtitle ?? ''}`.toLowerCase().includes(q));
  const groups = [
    { label: 'Teams', icon: <UsersRound className="size-4" />, items: filtered.filter((t) => t.type === 'team') },
    { label: 'API-Keys', icon: <KeyRound className="size-4" />, items: filtered.filter((t) => t.type === 'key') },
  ];

  return (
    <Dialog open={!!guardrail} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ShieldCheck className="size-5 text-brand" /> {guardrail?.name}</DialogTitle>
          <DialogDescription>
            {canEdit ? 'Lege fest, für welche Teams und API-Keys dieses Guardrail aktiv ist. Das Zuweisen erfordert die Enterprise-Lizenz des Inference Backends.' : 'Teams und API-Keys, denen dieses Guardrail zugewiesen ist.'}
          </DialogDescription>
        </DialogHeader>
        {guardrail?.defaultOn && (
          <p className="flex gap-2 rounded-lg border border-brand/30 bg-brand/10 p-3 text-xs">
            <Info className="mt-0.5 size-4 shrink-0 text-brand" />
            Dieses Guardrail ist global aktiv und greift unabhängig von Zuweisungen bei jeder Anfrage.
          </p>
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Team oder Key suchen …" className="pl-9" />
        </div>
        <div className="-mx-6 max-h-[50vh] space-y-4 overflow-y-auto px-6 pb-2">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">{group.icon} {group.label}</p>
              {group.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">Keine Einträge</p>
              ) : (
                <ul className="divide-y rounded-xl border">
                  {group.items.map((t) => {
                    const assigned = !!guardrail && t.guardrails.includes(guardrail.name);
                    const id = `assign-${t.type}-${t.id}`;
                    return (
                      <li key={id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
                          <p className="truncate text-sm font-medium">{t.name}</p>
                          {t.subtitle && <p className="truncate text-xs text-muted-foreground">{t.subtitle}</p>}
                        </label>
                        <Switch id={id} checked={assigned} disabled={!canEdit || pending} onCheckedChange={(v) => onToggle(t, v)} aria-label={`${guardrail?.name} für ${t.name}`} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
