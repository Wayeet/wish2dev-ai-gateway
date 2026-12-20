import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Boxes, Building2, Coins, Download, LayoutGrid, Rows3, Sparkles } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/animate-ui/components/radix/accordion';
import { BarList } from '@/components/charts/bar-list';
import { DataTable, type Column } from '@/components/common/data-table';
import { KpiCard } from '@/components/common/kpi-card';
import { PageHeader, Section } from '@/components/common/page-header';
import { EmptyState, ErrorState, PageSkeleton, WarningsBanner } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { formatCompact, formatCurrency, formatNumber, formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ModelsResponse, ModelView } from '@/types/api';

const MODE_LABEL: Record<string, string> = {
  chat: 'Chat',
  completion: 'Completion',
  embedding: 'Embedding',
  image_generation: 'Bildgenerierung',
  audio_transcription: 'Transkription',
  audio_speech: 'Sprachausgabe',
  rerank: 'Rerank',
  moderation: 'Moderation',
  responses: 'Responses',
};

export default function ModelsPage() {
  const [provider, setProvider] = useState<string | null>(null);
  const [view, setView] = useState<'cards' | 'table'>('table');
  const { data, error, isPending, refetch } = useQuery({ queryKey: ['models'], queryFn: () => api.get<ModelsResponse>('/models') });

  const providers = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of data?.models ?? []) map.set(m.provider ?? 'Unbekannt', (map.get(m.provider ?? 'Unbekannt') ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [data]);

  const header = (
    <PageHeader
      title="Modelle"
      description="Alle im Inference Backend angeschlossenen Modelle mit ihren Preisen (pro 1 Mio. Tokens), Fähigkeiten und der Nutzung der letzten 30 Tage."
      actions={
        <div className="flex rounded-full border bg-card p-0.5" role="group" aria-label="Ansicht">
          {(['table', 'cards'] as const).map((v) => (
            <Button key={v} size="sm" variant={view === v ? 'secondary' : 'ghost'} className="gap-1.5 rounded-full" onClick={() => setView(v)} aria-pressed={view === v}>
              {v === 'table' ? <Rows3 className="size-4" /> : <LayoutGrid className="size-4" />}
              {v === 'table' ? 'Tabelle' : 'Karten'}
            </Button>
          ))}
        </div>
      }
    />
  );

  if (isPending) return <div className="space-y-6">{header}<PageSkeleton /></div>;
  if (error || !data) return <div className="space-y-6">{header}<ErrorState error={error} onRetry={() => refetch()} /></div>;

  const models = provider ? data.models.filter((m) => (m.provider ?? 'Unbekannt') === provider) : data.models;
  const totalSpend = data.models.reduce((s, m) => s + (m.usage30d?.spend ?? 0), 0);
  const priced = data.models.filter((m) => (m.outputCostPerMTok ?? 0) > 0 || (m.inputCostPerMTok ?? 0) > 0);
  const cheapest = [...priced].sort((a, b) => (a.inputCostPerMTok ?? 0) - (b.inputCostPerMTok ?? 0))[0];

  const columns: Column<ModelView>[] = [
    {
      key: 'name',
      header: 'Modell',
      sortValue: (m) => m.name,
      cell: (m) => (
        <div className="min-w-48">
          <p className="font-medium">{m.name}</p>
          <p className="max-w-64 truncate text-xs text-muted-foreground" title={m.model ?? undefined}>{m.model}</p>
        </div>
      ),
    },
    { key: 'provider', header: 'Provider', sortValue: (m) => m.provider, cell: (m) => <Badge variant="outline" className="font-normal">{m.provider ?? '–'}</Badge> },
    { key: 'mode', header: 'Typ', sortValue: (m) => m.mode, cell: (m) => <span className="text-sm">{MODE_LABEL[m.mode ?? ''] ?? m.mode ?? '–'}</span> },
    { key: 'in', header: 'Input / 1M', align: 'right', sortValue: (m) => m.inputCostPerMTok, cell: (m) => <PriceCell value={m.inputCostPerMTok} custom={m.customPricing} /> },
    { key: 'out', header: 'Output / 1M', align: 'right', sortValue: (m) => m.outputCostPerMTok, cell: (m) => <PriceCell value={m.outputCostPerMTok} custom={m.customPricing} /> },
    { key: 'cache', header: 'Cache-Read / 1M', align: 'right', sortValue: (m) => m.cacheReadCostPerMTok, cell: (m) => formatPrice(m.cacheReadCostPerMTok) },
    { key: 'ctx', header: 'Kontext', align: 'right', sortValue: (m) => m.maxInputTokens, cell: (m) => (m.maxInputTokens ? formatCompact(m.maxInputTokens) : '–') },
    { key: 'spend', header: 'Kosten (30 T.)', align: 'right', sortValue: (m) => m.usage30d?.spend ?? 0, cell: (m) => <span className="font-medium">{formatCurrency(m.usage30d?.spend ?? 0)}</span> },
    { key: 'req', header: 'Anfragen (30 T.)', align: 'right', sortValue: (m) => m.usage30d?.requests ?? 0, cell: (m) => formatNumber(m.usage30d?.requests ?? 0) },
  ];

  const exportCsv = () =>
    downloadCsv(
      'modelle.csv',
      ['Modell', 'Backend-Modell', 'Provider', 'Typ', 'Input / 1M', 'Output / 1M', 'Cache-Read / 1M', 'Cache-Write / 1M', 'Max. Input-Tokens', 'Max. Output-Tokens', 'Kosten 30 Tage', 'Anfragen 30 Tage'],
      data.models.map((m) => [m.name, m.model, m.provider, m.mode, m.inputCostPerMTok, m.outputCostPerMTok, m.cacheReadCostPerMTok, m.cacheWriteCostPerMTok, m.maxInputTokens, m.maxOutputTokens, m.usage30d?.spend ?? 0, m.usage30d?.requests ?? 0]),
    );

  return (
    <div className="space-y-6">
      {header}
      <WarningsBanner warnings={data.warnings} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard highlight label="Angeschlossene Modelle" value={data.models.length} format={(v) => formatNumber(v)} icon={<Boxes />} hint={`${new Set(data.models.map((m) => m.name)).size} öffentliche Namen`} />
        <KpiCard label="Provider" value={providers.length} format={(v) => formatNumber(v)} icon={<Building2 />} hint={providers.slice(0, 3).map(([p]) => p).join(', ')} />
        <KpiCard label="Kosten aller Modelle" value={totalSpend} format={(v) => formatCurrency(v)} icon={<Coins />} hint="letzte 30 Tage" />
        <KpiCard label="Günstigster Input-Preis" value={cheapest?.inputCostPerMTok ?? null} format={(v) => formatPrice(v)} icon={<Sparkles />} hint={cheapest ? `${cheapest.name} · pro 1 Mio. Tokens` : undefined} />
      </div>

      {data.models.length === 0 ? (
        <EmptyState icon={<Boxes className="size-6" />} title="Keine Modelle gefunden" description="Im Inference Backend sind noch keine Modelle angeschlossen." />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Nach Provider filtern">
            <FilterChip active={provider === null} onClick={() => setProvider(null)} label="Alle" count={data.models.length} />
            {providers.map(([p, n]) => (
              <FilterChip key={p} active={provider === p} onClick={() => setProvider(provider === p ? null : p)} label={p} count={n} />
            ))}
          </div>

          {view === 'table' ? (
            <Section title="Modellübersicht" description="Preise in der Abrechnungswährung des Inference Backends" actions={<Button variant="outline" size="sm" className="gap-2" onClick={exportCsv}><Download className="size-4" /> CSV</Button>}>
              <DataTable rows={models} columns={columns} rowKey={(m) => m.id} searchText={(m) => `${m.name} ${m.model ?? ''} ${m.provider ?? ''}`} searchPlaceholder="Modell suchen …" initialSort={{ key: 'spend', dir: 'desc' }} pageSize={50} />
            </Section>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {models.map((m) => <ModelCard key={m.id} model={m} />)}
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Input-Preis im Vergleich" description="pro 1 Mio. Tokens">
              <BarList items={[...models].filter((m) => m.inputCostPerMTok !== null).sort((a, b) => (b.inputCostPerMTok ?? 0) - (a.inputCostPerMTok ?? 0)).slice(0, 10).map((m) => ({ id: m.id, label: m.name, value: m.inputCostPerMTok ?? 0 }))} format={(v) => formatPrice(v)} />
            </Section>
            <Section title="Output-Preis im Vergleich" description="pro 1 Mio. Tokens">
              <BarList items={[...models].filter((m) => m.outputCostPerMTok !== null).sort((a, b) => (b.outputCostPerMTok ?? 0) - (a.outputCostPerMTok ?? 0)).slice(0, 10).map((m) => ({ id: m.id, label: m.name, value: m.outputCostPerMTok ?? 0 }))} format={(v) => formatPrice(v)} />
            </Section>
          </div>
        </>
      )}
    </div>
  );
}

function PriceCell({ value, custom }: { value: number | null; custom: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {custom && <Badge variant="outline" className="px-1 py-0 text-[10px] font-normal" title="Eigener Preis im Inference Backend hinterlegt">eigen</Badge>}
      {formatPrice(value)}
    </span>
  );
}

function FilterChip({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition',
        active ? 'border-brand bg-brand text-brand-foreground' : 'bg-card hover:border-brand/60',
      )}
    >
      {label}
      <span className={cn('rounded-full px-1.5 text-xs tabular', active ? 'bg-black/10' : 'bg-muted text-muted-foreground')}>{count}</span>
    </button>
  );
}

function ModelCard({ model: m }: { model: ModelView }) {
  return (
    <article className="flex flex-col rounded-2xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-semibold tracking-tight">{m.name}</h3>
          <p className="truncate text-xs text-muted-foreground">{m.model}</p>
        </div>
        <Badge variant="outline" className="shrink-0 font-normal">{m.provider ?? '–'}</Badge>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <Price label="Input / 1M" value={m.inputCostPerMTok} />
        <Price label="Output / 1M" value={m.outputCostPerMTok} />
        {m.cacheReadCostPerMTok !== null && <Price label="Cache-Read / 1M" value={m.cacheReadCostPerMTok} />}
        {m.cacheWriteCostPerMTok !== null && <Price label="Cache-Write / 1M" value={m.cacheWriteCostPerMTok} />}
      </dl>

      <div className="mt-4 flex flex-wrap gap-1">
        <Badge variant="secondary" className="font-normal">{MODE_LABEL[m.mode ?? ''] ?? m.mode ?? 'Unbekannt'}</Badge>
        {m.maxInputTokens && <Badge variant="secondary" className="font-normal">{formatCompact(m.maxInputTokens)} Kontext</Badge>}
        {m.customPricing && <Badge variant="outline" className="font-normal">Eigener Preis</Badge>}
      </div>

      {(m.capabilities.length > 0 || m.otherCosts.length > 0 || m.tpm || m.rpm) && (
        <Accordion type="single" collapsible className="mt-2">
          <AccordionItem value="details" className="border-b-0">
            <AccordionTrigger className="py-2 text-xs text-muted-foreground">Fähigkeiten &amp; Limits</AccordionTrigger>
            <AccordionContent>
              <div className="flex flex-wrap gap-1 pb-2">
                {m.capabilities.map((c) => <Badge key={c} variant="outline" className="font-normal">{c}</Badge>)}
              </div>
              <ul className="space-y-1 text-xs text-muted-foreground">
                {m.maxOutputTokens && <li>Max. Output: {formatNumber(m.maxOutputTokens)} Tokens</li>}
                {m.tpm && <li>TPM-Limit: {formatNumber(m.tpm)}</li>}
                {m.rpm && <li>RPM-Limit: {formatNumber(m.rpm)}</li>}
                {m.otherCosts.map((c) => <li key={c.label}>{formatCurrency(c.value, { precise: true })} {c.label}</li>)}
              </ul>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}

      <div className="mt-auto flex items-center justify-between border-t pt-3 text-sm">
        <span className="text-muted-foreground">Letzte 30 Tage</span>
        <span className="tabular">
          <span className="font-medium">{formatCurrency(m.usage30d?.spend ?? 0)}</span>
          <span className="ml-2 text-xs text-muted-foreground">{formatNumber(m.usage30d?.requests ?? 0)} Req.</span>
        </span>
      </div>
    </article>
  );
}

function Price({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-xl bg-muted/60 p-2.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular">{formatPrice(value)}</dd>
    </div>
  );
}
