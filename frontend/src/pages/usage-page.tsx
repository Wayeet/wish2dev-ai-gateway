import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Coins,
  Database,
  DatabaseZap,
  Download,
  Gauge,
  Sparkles,
  Timer,
} from 'lucide-react';
import { Tabs, TabsContent, TabsContents, TabsList, TabsTrigger } from '@/components/animate-ui/components/radix/tabs';
import { StackedBarChart } from '@/components/charts/stacked-bar-chart';
import { TimeSeriesChart } from '@/components/charts/time-series-chart';
import { DataTable, type Column } from '@/components/common/data-table';
import { DateRangePicker } from '@/components/common/date-range-picker';
import { KpiCard } from '@/components/common/kpi-card';
import { PageHeader, Section } from '@/components/common/page-header';
import { ErrorState, PageSkeleton, WarningsBanner } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useDateRange } from '@/hooks/use-date-range';
import { api, qs } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { delta, formatCompact, formatCurrency, formatDuration, formatNumber, formatPercent } from '@/lib/format';
import { avgLatency, costPerRequest, shortModel, spendByModelSeries, successRate } from '@/lib/usage-helpers';
import { useBranding } from '@/providers/branding-provider';
import type { BreakdownItem, BreakdownKey, UsageReport } from '@/types/api';

const TABS: { key: BreakdownKey; label: string; entity: string }[] = [
  { key: 'modelGroups', label: 'Modelle', entity: 'Modell' },
  { key: 'providers', label: 'Provider', entity: 'Provider' },
  { key: 'apiKeys', label: 'API-Keys', entity: 'API-Key' },
  { key: 'teams', label: 'Teams', entity: 'Team' },
  { key: 'users', label: 'User', entity: 'User' },
  { key: 'endpoints', label: 'Endpunkte', entity: 'Endpunkt' },
  { key: 'mcpServers', label: 'MCP-Server', entity: 'MCP-Server' },
];

export default function UsagePage() {
  const [range, setRange] = useDateRange();
  const [model, setModel] = useState<string>('all');
  const [tab, setTab] = useState('overview');
  const { chartColors } = useBranding();

  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: ['usage', range.start, range.end, model],
    queryFn: () =>
      api.get<UsageReport>(`/usage${qs({ start: range.start, end: range.end, model: model === 'all' ? undefined : model })}`),
    placeholderData: keepPreviousData,
  });

  // Modellauswahl stammt aus dem ungefilterten Bericht.
  const { data: unfiltered } = useQuery({
    queryKey: ['usage', range.start, range.end, 'all'],
    queryFn: () => api.get<UsageReport>(`/usage${qs({ start: range.start, end: range.end })}`),
    enabled: model !== 'all',
  });
  const modelOptions = useMemo(
    () => ((model === 'all' ? data : unfiltered)?.breakdowns.modelGroups ?? []).map((m) => m.id),
    [data, unfiltered, model],
  );

  const header = (
    <PageHeader
      title="Nutzung"
      description="Alle Kennzahlen aus dem Inference Backend – Kosten, Anfragen, Tokens, Caching und Latenz, aufgeschlüsselt nach Modell, Provider, Key, Team und User."
      actions={
        <>
          <Select value={model} onValueChange={setModel}>
            <SelectTrigger className="w-52 rounded-full bg-card" aria-label="Nach Modell filtern">
              <SelectValue placeholder="Alle Modelle" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle Modelle</SelectItem>
              {modelOptions.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DateRangePicker value={range} onChange={setRange} />
        </>
      }
    />
  );

  if (isPending) return <div className="space-y-6">{header}<PageSkeleton /></div>;
  if (error || !data) return <div className="space-y-6">{header}<ErrorState error={error} onRetry={() => refetch()} /></div>;

  const t = data.totals;
  const p = data.previousTotals;
  const visibleTabs = TABS.filter((x) => x.key !== 'mcpServers' || data.breakdowns.mcpServers.length > 0);
  const stacked = spendByModelSeries(data.daily, chartColors, 5);

  return (
    <div className={`space-y-6 transition-opacity ${isFetching ? 'opacity-70' : ''}`}>
      {header}
      <WarningsBanner warnings={data.warnings} />

      <Tabs value={tab} onValueChange={setTab}>
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <TabsList className="h-10 bg-card shadow-sm ring-1 ring-border">
            <TabsTrigger value="overview" className="px-3">Übersicht</TabsTrigger>
            {visibleTabs.map((x) => (
              <TabsTrigger key={x.key} value={x.key} className="px-3">
                {x.label}
                <span className="ml-1 rounded-full bg-muted px-1.5 text-[10px] tabular text-muted-foreground">{data.breakdowns[x.key].length}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContents className="mt-4">
          <TabsContent value="overview" className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <KpiCard label="Ausgaben" value={t.spend} format={(v) => formatCurrency(v)} change={delta(t.spend, p?.spend)} invertChange icon={<Coins />} highlight />
              <KpiCard label="Anfragen gesamt" value={t.requests} format={(v) => formatNumber(v)} change={delta(t.requests, p?.requests)} icon={<Activity />} />
              <KpiCard label="Erfolgreich" value={t.successfulRequests} format={(v) => formatNumber(v)} icon={<CheckCircle2 />} hint={`Quote ${formatPercent(successRate(t))}`} />
              <KpiCard label="Fehlgeschlagen" value={t.failedRequests} format={(v) => formatNumber(v)} change={delta(t.failedRequests, p?.failedRequests)} invertChange icon={<AlertCircle />} />
              <KpiCard label="Ø Kosten / Anfrage" value={costPerRequest(t)} format={(v) => formatCurrency(v, { precise: true })} icon={<Gauge />} />
              <KpiCard label="Tokens gesamt" value={t.totalTokens} format={(v) => formatCompact(v)} change={delta(t.totalTokens, p?.totalTokens)} icon={<Sparkles />} />
              <KpiCard label="Input-Tokens" value={t.promptTokens} format={(v) => formatCompact(v)} icon={<ArrowDownToLine />} />
              <KpiCard label="Output-Tokens" value={t.completionTokens} format={(v) => formatCompact(v)} icon={<ArrowUpFromLine />} />
              <KpiCard label="Cache-Treffer (Read)" value={t.cacheReadTokens} format={(v) => formatCompact(v)} icon={<Database />} hint={t.promptTokens ? `${formatPercent(t.cacheReadTokens / t.promptTokens)} der Input-Tokens` : undefined} />
              <KpiCard label="Ø Antwortzeit" value={avgLatency(t)} format={(v) => formatDuration(v)} icon={<Timer />} hint={t.cacheCreationTokens ? `${formatCompact(t.cacheCreationTokens)} Cache-Writes` : undefined} />
            </div>

            <Section title="Ausgaben pro Tag" description="Aufgeteilt nach den fünf teuersten Modellen">
              <StackedBarChart data={stacked.data} series={stacked.series} format={(v) => formatCurrency(v)} totalLabel="Tagesausgaben" />
            </Section>

            <div className="grid gap-4 lg:grid-cols-2">
              <Section title="Anfragen pro Tag" description="Erfolgreich und fehlgeschlagen">
                <StackedBarChart
                  height={240}
                  data={data.daily.map((d) => ({ date: d.date, ok: d.successfulRequests, failed: d.failedRequests }))}
                  series={[
                    { key: 'ok', label: 'Erfolgreich', color: chartColors[0] },
                    { key: 'failed', label: 'Fehlgeschlagen', color: 'var(--danger)' },
                  ]}
                  format={(v) => formatNumber(v)}
                  formatAxis={(v) => formatCompact(v)}
                  totalLabel="Anfragen"
                />
              </Section>
              <Section title="Tokens pro Tag" description="Input und Output">
                <StackedBarChart
                  height={240}
                  data={data.daily.map((d) => ({ date: d.date, input: d.promptTokens, output: d.completionTokens }))}
                  series={[
                    { key: 'input', label: 'Input', color: chartColors[0] },
                    { key: 'output', label: 'Output', color: chartColors[1] },
                  ]}
                  format={(v) => formatNumber(v)}
                  formatAxis={(v) => formatCompact(v)}
                  totalLabel="Tokens"
                />
              </Section>
              <Section title="Ø Antwortzeit pro Tag">
                <TimeSeriesChart data={data.daily} value={(d) => avgLatency(d) ?? 0} format={(v) => formatDuration(v)} label="Ø Antwortzeit" height={220} />
              </Section>
              <Section title="Cache-Nutzung pro Tag" description="Aus dem Prompt-Cache gelesene Tokens">
                <TimeSeriesChart data={data.daily} value={(d) => d.cacheReadTokens} format={(v) => formatNumber(v)} formatAxis={(v) => formatCompact(v)} label="Cache-Read-Tokens" variant="bar" height={220} />
              </Section>
            </div>
          </TabsContent>

          {visibleTabs.map((x) => (
            <TabsContent key={x.key} value={x.key}>
              <BreakdownTable items={data.breakdowns[x.key]} entity={x.entity} total={t.spend} filename={`nutzung-${x.key}-${range.start}-${range.end}.csv`} isModel={x.key === 'modelGroups'} />
            </TabsContent>
          ))}
        </TabsContents>
      </Tabs>
    </div>
  );
}

function BreakdownTable({ items, entity, total, filename, isModel }: { items: BreakdownItem[]; entity: string; total: number; filename: string; isModel?: boolean }) {
  const label = (i: BreakdownItem) => (isModel ? shortModel(i.label) : i.label === i.id && i.id.length > 24 ? `${i.id.slice(0, 12)}…` : i.label);

  const columns: Column<BreakdownItem>[] = [
    {
      key: 'name',
      header: entity,
      sortValue: (r) => r.label,
      cell: (r) => (
        <div className="min-w-40">
          <p className="font-medium">{label(r)}</p>
          {r.label !== r.id && <p className="max-w-64 truncate text-xs text-muted-foreground" title={r.id}>{r.id}</p>}
        </div>
      ),
    },
    {
      key: 'spend',
      header: 'Ausgaben',
      align: 'right',
      sortValue: (r) => r.spend,
      cell: (r) => (
        <div className="flex min-w-36 flex-col items-end gap-1">
          <span className="font-medium">{formatCurrency(r.spend)}</span>
          <span className="flex w-full items-center justify-end gap-2 text-xs text-muted-foreground">
            <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
              <span className="block h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${total ? (r.spend / total) * 100 : 0}%` }} />
            </span>
            {formatPercent(total ? r.spend / total : 0)}
          </span>
        </div>
      ),
    },
    { key: 'requests', header: 'Anfragen', align: 'right', sortValue: (r) => r.requests, cell: (r) => formatNumber(r.requests) },
    {
      key: 'failed',
      header: 'Fehler',
      align: 'right',
      sortValue: (r) => r.failedRequests,
      cell: (r) => (
        <span className={r.failedRequests ? 'text-danger' : 'text-muted-foreground'}>
          {formatNumber(r.failedRequests)}
          {r.requests > 0 && r.failedRequests > 0 && <span className="ml-1 text-xs">({formatPercent(r.failedRequests / r.requests)})</span>}
        </span>
      ),
    },
    { key: 'in', header: 'Input-Tokens', align: 'right', sortValue: (r) => r.promptTokens, cell: (r) => formatCompact(r.promptTokens) },
    { key: 'out', header: 'Output-Tokens', align: 'right', sortValue: (r) => r.completionTokens, cell: (r) => formatCompact(r.completionTokens) },
    { key: 'cache', header: 'Cache-Read', align: 'right', sortValue: (r) => r.cacheReadTokens, cell: (r) => formatCompact(r.cacheReadTokens) },
    { key: 'cpr', header: 'Ø Kosten / Anfr.', align: 'right', sortValue: (r) => costPerRequest(r), cell: (r) => formatCurrency(costPerRequest(r), { precise: true }) },
    { key: 'lat', header: 'Ø Latenz', align: 'right', sortValue: (r) => avgLatency(r), cell: (r) => formatDuration(avgLatency(r)) },
  ];

  const exportCsv = () =>
    downloadCsv(
      filename,
      [entity, 'ID', 'Ausgaben', 'Anfragen', 'Erfolgreich', 'Fehlgeschlagen', 'Input-Tokens', 'Output-Tokens', 'Cache-Read', 'Cache-Write', 'Ø Latenz (ms)'],
      items.map((i) => [i.label, i.id, Number(i.spend.toFixed(6)), i.requests, i.successfulRequests, i.failedRequests, i.promptTokens, i.completionTokens, i.cacheReadTokens, i.cacheCreationTokens, avgLatency(i) !== null ? Math.round(avgLatency(i)!) : null]),
    );

  return (
    <Section title={`Nutzung nach ${entity}`} description={`${items.length} Einträge im Zeitraum`} actions={
      <Button variant="outline" size="sm" className="gap-2" onClick={exportCsv} disabled={!items.length}>
        <Download className="size-4" /> CSV
      </Button>
    }>
      <DataTable
        rows={items}
        columns={columns}
        rowKey={(r) => r.id}
        searchText={(r) => `${r.label} ${r.id}`}
        searchPlaceholder={`${entity} suchen …`}
        initialSort={{ key: 'spend', dir: 'desc' }}
        empty={
          <span className="inline-flex items-center gap-2">
            <DatabaseZap className="size-4" /> Keine Daten für diesen Zeitraum
          </span>
        }
      />
    </Section>
  );
}
