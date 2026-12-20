import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Coins,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { BarList } from '@/components/charts/bar-list';
import { StackedBarChart } from '@/components/charts/stacked-bar-chart';
import { TimeSeriesChart } from '@/components/charts/time-series-chart';
import { BudgetMeter } from '@/components/common/budget-meter';
import { DateRangePicker } from '@/components/common/date-range-picker';
import { KpiCard } from '@/components/common/kpi-card';
import { PageHeader, Section } from '@/components/common/page-header';
import { ErrorState, PageSkeleton, WarningsBanner } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { useDateRange } from '@/hooks/use-date-range';
import { api, qs } from '@/lib/api';
import { delta, formatCompact, formatCurrency, formatDuration, formatNumber, formatPercent } from '@/lib/format';
import { avgLatency, costPerRequest, shortModel, spendByModelSeries, successRate } from '@/lib/usage-helpers';
import { useAuth } from '@/providers/auth-provider';
import { useBranding } from '@/providers/branding-provider';
import type { DashboardOverview } from '@/types/api';

const TYPE_LABEL = { team: 'Team', user: 'User', key: 'Key' } as const;

export default function DashboardPage() {
  const [range, setRange] = useDateRange();
  const { user, can } = useAuth();
  const { chartColors } = useBranding();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['dashboard', range.start, range.end],
    queryFn: () => api.get<DashboardOverview>(`/dashboard${qs({ start: range.start, end: range.end })}`),
  });

  const header = (
    <PageHeader
      title={`Hallo ${user?.displayName ?? ''}`.trim()}
      description="Die wichtigsten Kennzahlen deiner KI-Plattform auf einen Blick."
      actions={<DateRangePicker value={range} onChange={setRange} />}
    />
  );

  if (isPending) return <div className="space-y-6">{header}<PageSkeleton /></div>;
  if (error || !data) return <div className="space-y-6">{header}<ErrorState error={error} onRetry={() => refetch()} /></div>;

  const t = data.totals;
  const p = data.previousTotals;
  const stacked = spendByModelSeries(data.daily, chartColors, 5);

  const counts = [
    { label: 'Modelle', value: data.counts.models, icon: <Boxes className="size-4" />, to: '/models', perm: 'models.view' as const },
    { label: 'Teams', value: data.counts.teams, icon: <UsersRound className="size-4" />, to: '/spending', perm: 'spending.view' as const },
    { label: 'User', value: data.counts.users, icon: <Users className="size-4" />, to: '/spending', perm: 'spending.view' as const },
    { label: 'API-Keys', value: data.counts.keys, icon: <KeyRound className="size-4" />, to: '/spending', perm: 'spending.view' as const },
    { label: 'Guardrails', value: data.counts.guardrails, icon: <ShieldCheck className="size-4" />, to: '/guardrails', perm: 'guardrails.view' as const },
    { label: 'Budgets', value: data.counts.budgets, icon: <Wallet className="size-4" />, to: '/spending', perm: 'spending.view' as const },
  ];

  return (
    <div className="space-y-6">
      {header}
      <WarningsBanner warnings={data.warnings} />

      {/* KPI-Bento */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          highlight
          className="sm:col-span-2 xl:row-span-2"
          label="Ausgaben im Zeitraum"
          value={t.spend}
          format={(v) => formatCurrency(v)}
          change={delta(t.spend, p?.spend)}
          invertChange
          icon={<Coins />}
          hint={p ? `Vorzeitraum: ${formatCurrency(p.spend)}` : undefined}
        >
          <TimeSeriesChart data={data.daily} value={(d) => d.spend} format={(v) => formatCurrency(v)} label="Ausgaben" height={170} />
        </KpiCard>
        <KpiCard label="Anfragen" value={t.requests} format={(v) => formatNumber(v)} change={delta(t.requests, p?.requests)} icon={<Activity />} hint={`${formatNumber(t.failedRequests)} fehlgeschlagen`} />
        <KpiCard label="Tokens" value={t.totalTokens} format={(v) => formatCompact(v)} change={delta(t.totalTokens, p?.totalTokens)} icon={<Sparkles />} hint={`${formatCompact(t.promptTokens)} Input · ${formatCompact(t.completionTokens)} Output`} />
        <KpiCard label="Erfolgsquote" value={successRate(t)} format={(v) => formatPercent(v)} icon={<CheckCircle2 />} hint={`${formatNumber(t.successfulRequests)} erfolgreich`} />
        <KpiCard label="Ø Antwortzeit" value={avgLatency(t)} format={(v) => formatDuration(v)} change={p ? delta(avgLatency(t) ?? 0, avgLatency(p)) : null} invertChange icon={<Timer />} hint={`Ø ${formatCurrency(costPerRequest(t), { precise: true })} pro Anfrage`} />
      </div>

      {/* Verlauf + Budgets */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Section
          className="xl:col-span-2"
          title="Ausgaben pro Tag"
          description="Aufgeteilt nach den fünf teuersten Modellen im Zeitraum"
          actions={can('usage.view') && <MoreLink to="/usage">Details</MoreLink>}
        >
          <StackedBarChart data={stacked.data} series={stacked.series} format={(v) => formatCurrency(v)} formatAxis={(v) => formatCurrency(v)} totalLabel="Tagesausgaben" />
        </Section>

        {can('spending.view') ? (
          <Section title="Budget-Warnungen" description="Auslastung ab 75 %" actions={<MoreLink to="/spending">Alle Budgets</MoreLink>}>
            {data.budgetAlerts.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
                <CheckCircle2 className="size-8 text-success" />
                Alle Budgets sind im grünen Bereich.
              </div>
            ) : (
              <ul className="space-y-4">
                {data.budgetAlerts.map((b) => (
                  <li key={`${b.type}-${b.id}`} className="space-y-1.5">
                    <div className="flex items-center gap-2 text-sm">
                      <Badge variant="secondary" className="shrink-0">{TYPE_LABEL[b.type]}</Badge>
                      <span className="truncate font-medium">{b.name}</span>
                    </div>
                    <BudgetMeter spend={b.spend} maxBudget={b.maxBudget} utilization={b.utilization} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : (
          <Section title="Top-Provider" description="Ausgaben nach Anbieter">
            <BarList items={data.top.providers.map((i) => ({ id: i.id, label: i.label, value: i.spend }))} format={(v) => formatCurrency(v)} />
          </Section>
        )}
      </div>

      {/* Top-Listen */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Section title="Top-Modelle" description="Nach Ausgaben">
          <BarList items={data.top.models.map((i) => ({ id: i.id, label: shortModel(i.label), value: i.spend, secondary: `${formatCompact(i.requests)} Req.` }))} format={(v) => formatCurrency(v)} />
        </Section>
        <Section title="Top-Teams" description="Nach Ausgaben">
          <BarList items={data.top.teams.map((i) => ({ id: i.id, label: i.label, value: i.spend }))} format={(v) => formatCurrency(v)} emptyText="Keine Team-Nutzung im Zeitraum" />
        </Section>
        <Section title="Top-API-Keys" description="Nach Ausgaben">
          <BarList items={data.top.apiKeys.map((i) => ({ id: i.id, label: i.label === i.id ? `${i.id.slice(0, 10)}…` : i.label, value: i.spend }))} format={(v) => formatCurrency(v)} />
        </Section>
      </div>

      {/* Bestand */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {counts.map((c) => {
          const content = (
            <>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="text-brand">{c.icon}</span>
                {c.label}
              </span>
              <span className="mt-1 block text-2xl font-semibold tabular">{c.value ?? '–'}</span>
            </>
          );
          return can(c.perm) ? (
            <Link key={c.label} to={c.to} className="rounded-2xl border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md">
              {content}
            </Link>
          ) : (
            <div key={c.label} className="rounded-2xl border bg-card p-4 shadow-sm">{content}</div>
          );
        })}
      </div>
    </div>
  );
}

function MoreLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  );
}
