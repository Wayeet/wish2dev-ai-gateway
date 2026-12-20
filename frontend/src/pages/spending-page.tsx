import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertOctagon, AlertTriangle, Coins, KeyRound, Pencil, Plus, UsersRound, UserRound, Wallet } from 'lucide-react';
import { Switch } from '@/components/animate-ui/components/radix/switch';
import { Tabs, TabsContent, TabsContents, TabsList, TabsTrigger } from '@/components/animate-ui/components/radix/tabs';
import { BudgetMeter, budgetStatus } from '@/components/common/budget-meter';
import { DataTable, type Column } from '@/components/common/data-table';
import { KpiCard } from '@/components/common/kpi-card';
import { PageHeader, Section } from '@/components/common/page-header';
import { ErrorState, PageSkeleton, WarningsBanner } from '@/components/common/states';
import { BudgetDialog } from '@/components/spending/budget-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { formatBudgetDuration, formatCurrency, formatDate, formatNumber } from '@/lib/format';
import { useAuth } from '@/providers/auth-provider';
import type { BudgetEntity, BudgetsResponse, BudgetTargetType } from '@/types/api';

const TABS: { key: 'teams' | 'users' | 'keys'; type: BudgetTargetType; label: string; icon: React.ReactNode }[] = [
  { key: 'teams', type: 'team', label: 'Teams', icon: <UsersRound className="size-4" /> },
  { key: 'users', type: 'user', label: 'User', icon: <UserRound className="size-4" /> },
  { key: 'keys', type: 'key', label: 'API-Keys', icon: <KeyRound className="size-4" /> },
];

export default function SpendingPage() {
  const { can } = useAuth();
  const canEdit = can('spending.edit');
  const [onlyWithBudget, setOnlyWithBudget] = useState(false);
  const [dialog, setDialog] = useState<{ open: boolean; entity: BudgetEntity | null }>({ open: false, entity: null });

  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['budgets'],
    queryFn: () => api.get<BudgetsResponse>('/budgets'),
  });

  const stats = useMemo(() => {
    if (!data) return null;
    const all = [...data.teams, ...data.users, ...data.keys];
    const budgeted = all.filter((b) => b.maxBudget !== null);
    return {
      teamSpend: data.teams.reduce((s, t) => s + t.spend, 0),
      teamBudget: data.teams.reduce((s, t) => s + (t.maxBudget ?? 0), 0),
      budgeted: budgeted.length,
      exceeded: budgeted.filter((b) => budgetStatus(b.utilization) === 'critical').length,
      warning: budgeted.filter((b) => budgetStatus(b.utilization) === 'warning').length,
    };
  }, [data]);

  const header = (
    <PageHeader
      title="Ausgaben"
      description="Budgets und laufende Ausgaben. Lege fest, ob ein Budget auf einem Team, einem User oder einem API-Key liegt – und begrenze bei Bedarf einzelne Modelle."
      actions={
        canEdit && (
          <Button className="gap-2 rounded-full" onClick={() => setDialog({ open: true, entity: null })} disabled={!data}>
            <Plus className="size-4" /> Budget zuweisen
          </Button>
        )
      }
    />
  );

  if (isPending) return <div className="space-y-6">{header}<PageSkeleton /></div>;
  if (error || !data || !stats) return <div className="space-y-6">{header}<ErrorState error={error} onRetry={() => refetch()} /></div>;

  const columns = (type: BudgetTargetType): Column<BudgetEntity>[] => [
    {
      key: 'name',
      header: type === 'team' ? 'Team' : type === 'user' ? 'User' : 'API-Key',
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="min-w-44">
          <p className="flex items-center gap-2 font-medium">
            {r.name}
            {r.blocked && <Badge variant="destructive">Gesperrt</Badge>}
          </p>
          {r.subtitle && <p className="max-w-72 truncate text-xs text-muted-foreground">{r.subtitle}</p>}
        </div>
      ),
    },
    {
      key: 'budget',
      header: 'Ausgaben / Budget',
      sortValue: (r) => r.utilization ?? -1,
      cell: (r) => <BudgetMeter spend={r.spend} maxBudget={r.maxBudget} utilization={r.utilization} />,
    },
    {
      key: 'period',
      header: 'Zeitraum',
      sortValue: (r) => r.budgetDuration,
      cell: (r) => (
        <div className="text-sm">
          <p>{formatBudgetDuration(r.budgetDuration)}</p>
          {r.budgetResetAt && <p className="text-xs text-muted-foreground">Reset am {formatDate(r.budgetResetAt)}</p>}
        </div>
      ),
    },
    {
      key: 'models',
      header: 'Modell-Budgets',
      sortValue: (r) => r.modelBudgets.length,
      cell: (r) =>
        r.modelBudgets.length === 0 ? (
          <span className="text-xs text-muted-foreground">–</span>
        ) : (
          <div className="flex max-w-72 flex-wrap gap-1">
            {r.modelBudgets.map((m) => (
              <Badge key={m.model} variant="outline" className="font-normal" title={formatBudgetDuration(m.budgetDuration)}>
                {m.model}: {formatCurrency(m.maxBudget)}
              </Badge>
            ))}
          </div>
        ),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right' as const,
            cell: (r: BudgetEntity) => (
              <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setDialog({ open: true, entity: r })}>
                <Pencil className="size-3.5" /> Bearbeiten
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {header}
      <WarningsBanner warnings={data.warnings} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard highlight label="Ausgaben aller Teams" value={stats.teamSpend} format={(v) => formatCurrency(v)} icon={<Coins />} hint="laufende Budgetperioden" />
        <KpiCard label="Team-Budgets gesamt" value={stats.teamBudget} format={(v) => formatCurrency(v)} icon={<Wallet />} hint={`${formatNumber(stats.budgeted)} Budgets aktiv`} />
        <KpiCard label="Fast erreicht" value={stats.warning} format={(v) => formatNumber(v)} icon={<AlertTriangle />} hint="Auslastung ≥ 80 %" />
        <KpiCard label="Überschritten" value={stats.exceeded} format={(v) => formatNumber(v)} icon={<AlertOctagon />} hint="Anfragen werden blockiert" />
      </div>

      <Tabs defaultValue="teams">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList className="h-10 bg-card shadow-sm ring-1 ring-border">
            {TABS.map((tab) => (
              <TabsTrigger key={tab.key} value={tab.key} className="gap-1.5 px-3">
                {tab.icon}
                {tab.label}
                <span className="ml-1 rounded-full bg-muted px-1.5 text-[10px] tabular text-muted-foreground">{data[tab.key].length}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex items-center gap-2">
            <Switch id="only-budget" checked={onlyWithBudget} onCheckedChange={setOnlyWithBudget} />
            <Label htmlFor="only-budget" className="text-sm font-normal">Nur mit Budget</Label>
          </div>
        </div>

        <TabsContents className="mt-4">
          {TABS.map((tab) => (
            <TabsContent key={tab.key} value={tab.key}>
              <Section title={`Budgets – ${tab.label}`} description={`${data[tab.key].filter((b) => b.maxBudget !== null).length} von ${data[tab.key].length} mit Budget`}>
                <DataTable
                  rows={onlyWithBudget ? data[tab.key].filter((b) => b.maxBudget !== null || b.modelBudgets.length) : data[tab.key]}
                  columns={columns(tab.type)}
                  rowKey={(r) => r.id}
                  searchText={(r) => `${r.name} ${r.subtitle ?? ''} ${r.id}`}
                  initialSort={{ key: 'budget', dir: 'desc' }}
                />
              </Section>
            </TabsContent>
          ))}
        </TabsContents>
      </Tabs>

      {canEdit && (
        <BudgetDialog
          open={dialog.open}
          onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
          entity={dialog.entity}
          candidates={{ team: data.teams, user: data.users, key: data.keys }}
          availableModels={data.availableModels}
        />
      )}
    </div>
  );
}
