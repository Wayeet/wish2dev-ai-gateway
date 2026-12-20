import { litellm } from './litellm.service.js';
import { TtlCache } from '../utils/ttl-cache.util.js';
import type {
  BreakdownMetrics,
  DailyActivityResponse,
  DailySpendData,
  MetricWithMetadata,
  SpendMetrics,
} from '../types/litellm.types.js';

/** Normalisierte Kennzahlen, wie sie das Frontend erhält. */
export interface Metrics {
  spend: number;
  requests: number;
  successfulRequests: number;
  failedRequests: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  cachingSavings: number;
  totalResponseTimeMs: number;
  timedRequests: number;
}

export interface BreakdownItem extends Metrics {
  id: string;
  label: string;
  meta?: Record<string, unknown>;
}

export interface DailyPoint extends Metrics {
  date: string;
  byModel: Record<string, number>;
}

export type BreakdownKey =
  | 'models'
  | 'modelGroups'
  | 'providers'
  | 'apiKeys'
  | 'endpoints'
  | 'mcpServers'
  | 'teams'
  | 'users';

export interface UsageReport {
  range: { start: string; end: string };
  totals: Metrics;
  daily: DailyPoint[];
  breakdowns: Record<BreakdownKey, BreakdownItem[]>;
  warnings: string[];
}

const emptyMetrics = (): Metrics => ({
  spend: 0,
  requests: 0,
  successfulRequests: 0,
  failedRequests: 0,
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
  cacheReadTokens: 0,
  cacheCreationTokens: 0,
  cachingSavings: 0,
  totalResponseTimeMs: 0,
  timedRequests: 0,
});

function addMetrics(target: Metrics, m: SpendMetrics | undefined): void {
  if (!m) return;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const successful = n(m.successful_requests);
  const failed = n(m.failed_requests);
  target.spend += n(m.spend);
  target.successfulRequests += successful;
  target.failedRequests += failed;
  target.requests += n(m.api_requests) || successful + failed;
  target.promptTokens += n(m.prompt_tokens);
  target.completionTokens += n(m.completion_tokens);
  target.totalTokens += n(m.total_tokens) || n(m.prompt_tokens) + n(m.completion_tokens);
  target.cacheReadTokens += n(m.cache_read_input_tokens);
  target.cacheCreationTokens += n(m.cache_creation_input_tokens);
  target.cachingSavings += n(m.prompt_caching_savings_spend);
  target.totalResponseTimeMs += n(m.total_response_time_ms);
  target.timedRequests += n(m.timed_requests);
}

function pickLabel(id: string, meta: Record<string, unknown> | undefined, keys: string[]): string {
  for (const k of keys) {
    const v = meta?.[k];
    if (typeof v === 'string' && v.trim()) return v;
  }
  return id;
}

class BreakdownAccumulator {
  private items = new Map<string, BreakdownItem>();

  constructor(private readonly labelKeys: string[] = []) {}

  add(source: Record<string, MetricWithMetadata> | undefined) {
    if (!source) return;
    for (const [id, entry] of Object.entries(source)) {
      let item = this.items.get(id);
      if (!item) {
        item = { id, label: pickLabel(id, entry.metadata, this.labelKeys), ...emptyMetrics() };
        if (entry.metadata && Object.keys(entry.metadata).length) item.meta = { ...entry.metadata };
        this.items.set(id, item);
      } else if (item.label === id) {
        item.label = pickLabel(id, entry.metadata, this.labelKeys);
      }
      addMetrics(item, entry.metrics);
    }
  }

  result(): BreakdownItem[] {
    return [...this.items.values()].sort((a, b) => b.spend - a.spend || b.requests - a.requests);
  }
}

/** Lädt alle Seiten eines Daily-Activity-Endpunkts und führt Ergebnisse pro Datum zusammen. */
async function fetchAllDailyActivity(
  path: string,
  query: Record<string, string | number | undefined>,
  pageSize: number,
): Promise<DailySpendData[]> {
  const all: DailySpendData[] = [];
  const MAX_PAGES = 50;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await litellm.get<DailyActivityResponse>(path, { ...query, page, page_size: pageSize });
    all.push(...(res.results ?? []));
    const meta = res.metadata;
    const hasMore = meta?.has_more ?? (meta?.total_pages !== undefined && page < meta.total_pages);
    if (!hasMore) break;
  }
  return all;
}

const cache = new TtlCache<UsageReport>(60_000);

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function defaultRange(days = 30): { start: string; end: string } {
  const end = new Date();
  const start = new Date(end.getTime() - (days - 1) * 86_400_000);
  return { start: isoDate(start), end: isoDate(end) };
}

/** Füllt fehlende Tage mit Nullwerten, damit Diagramme lückenlos sind. */
function fillDays(start: string, end: string, byDate: Map<string, DailyPoint>): DailyPoint[] {
  const out: DailyPoint[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cursor <= last && out.length < 1000) {
    const key = isoDate(cursor);
    out.push(byDate.get(key) ?? { date: key, byModel: {}, ...emptyMetrics() });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

export const usageService = {
  async getReport(start: string, end: string, filters: { model?: string } = {}): Promise<UsageReport> {
    const cacheKey = `${start}|${end}|${filters.model ?? ''}`;
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    const warnings: string[] = [];
    const baseQuery = { start_date: start, end_date: end, model: filters.model };

    const [userActivity, teamActivity] = await Promise.all([
      fetchAllDailyActivity('/user/daily/activity', baseQuery, 1000),
      fetchAllDailyActivity('/team/daily/activity', baseQuery, 1000).catch((error: unknown) => {
        warnings.push(
          `Team-Auswertung nicht verfügbar: ${error instanceof Error ? error.message : String(error)}`,
        );
        return [] as DailySpendData[];
      }),
    ]);

    const totals = emptyMetrics();
    const byDate = new Map<string, DailyPoint>();
    const acc = {
      models: new BreakdownAccumulator(),
      modelGroups: new BreakdownAccumulator(),
      providers: new BreakdownAccumulator(),
      apiKeys: new BreakdownAccumulator(['key_alias', 'key_name']),
      endpoints: new BreakdownAccumulator(),
      mcpServers: new BreakdownAccumulator(['mcp_server_name', 'server_name']),
      teams: new BreakdownAccumulator(['team_alias', 'alias', 'team_name']),
      users: new BreakdownAccumulator(['user_email', 'user_alias']),
    };

    for (const day of userActivity) {
      const date = String(day.date).slice(0, 10);
      let point = byDate.get(date);
      if (!point) {
        point = { date, byModel: {}, ...emptyMetrics() };
        byDate.set(date, point);
      }
      addMetrics(point, day.metrics);
      addMetrics(totals, day.metrics);

      const b: BreakdownMetrics = day.breakdown ?? {};
      acc.models.add(b.models);
      acc.modelGroups.add(b.model_groups);
      acc.providers.add(b.providers);
      acc.apiKeys.add(b.api_keys);
      acc.endpoints.add(b.endpoints);
      acc.mcpServers.add(b.mcp_servers);
      acc.users.add(b.entities);
      if (b.teams) acc.teams.add(b.teams);

      for (const [model, entry] of Object.entries(b.models ?? {})) {
        point.byModel[model] = (point.byModel[model] ?? 0) + (entry.metrics?.spend ?? 0);
      }
    }

    for (const day of teamActivity) acc.teams.add(day.breakdown?.entities);

    const report: UsageReport = {
      range: { start, end },
      totals,
      daily: fillDays(start, end, byDate),
      breakdowns: {
        models: acc.models.result(),
        modelGroups: acc.modelGroups.result(),
        providers: acc.providers.result(),
        apiKeys: acc.apiKeys.result(),
        endpoints: acc.endpoints.result(),
        mcpServers: acc.mcpServers.result(),
        teams: acc.teams.result(),
        users: acc.users.result(),
      },
      warnings,
    };
    cache.set(cacheKey, report);
    return report;
  },

  /** Kennzahlen des aktuellen Zeitraums und des gleich langen Vorzeitraums (für Trends). */
  async getComparison(start: string, end: string) {
    const startDate = new Date(`${start}T00:00:00Z`);
    const endDate = new Date(`${end}T00:00:00Z`);
    const days = Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
    const prevEnd = new Date(startDate.getTime() - 86_400_000);
    const prevStart = new Date(prevEnd.getTime() - (days - 1) * 86_400_000);
    const [current, previous] = await Promise.all([
      this.getReport(start, end),
      this.getReport(isoDate(prevStart), isoDate(prevEnd)).catch(() => null),
    ]);
    return { current, previousTotals: previous?.totals ?? null, previousRange: previous?.range ?? null };
  },

  clearCache() {
    cache.clear();
  },
};
