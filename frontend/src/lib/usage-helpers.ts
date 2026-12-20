import type { StackSeries } from '@/components/charts/stacked-bar-chart';
import type { DailyPoint, Metrics } from '@/types/api';

const OTHER_COLOR = '#9aa3af';

/**
 * Baut gestapelte Tagesdaten „Kosten pro Modell“: die Top-N-Modelle des
 * Zeitraums erhalten Farben in fester Reihenfolge, der Rest wird zu „Sonstige“.
 */
export function spendByModelSeries(daily: DailyPoint[], colors: string[], topN = 5) {
  const totals = new Map<string, number>();
  for (const d of daily) for (const [m, v] of Object.entries(d.byModel)) totals.set(m, (totals.get(m) ?? 0) + v);
  const ranked = [...totals.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const top = ranked.slice(0, Math.min(topN, colors.length)).map(([m]) => m);
  const hasOther = ranked.length > top.length;

  const series: StackSeries[] = top.map((m, i) => ({ key: `m${i}`, label: shortModel(m), color: colors[i] }));
  if (hasOther) series.push({ key: 'other', label: 'Sonstige', color: OTHER_COLOR });

  const data = daily.map((d) => {
    const row: { date: string } & Record<string, number | string> = { date: d.date };
    let other = 0;
    for (const [m, v] of Object.entries(d.byModel)) {
      const idx = top.indexOf(m);
      if (idx >= 0) row[`m${idx}`] = v;
      else other += v;
    }
    top.forEach((_, i) => (row[`m${i}`] ??= 0));
    if (hasOther) row.other = other;
    return row;
  });

  return { data, series };
}

/** Kürzt „anthropic/claude-sonnet-4-5“ zu „claude-sonnet-4-5“. */
export function shortModel(model: string) {
  const parts = model.split('/');
  return parts[parts.length - 1] || model;
}

export function successRate(m: Pick<Metrics, 'successfulRequests' | 'requests'>) {
  return m.requests > 0 ? m.successfulRequests / m.requests : null;
}

export function avgLatency(m: Pick<Metrics, 'totalResponseTimeMs' | 'timedRequests'>) {
  return m.timedRequests > 0 ? m.totalResponseTimeMs / m.timedRequests : null;
}

export function costPerRequest(m: Pick<Metrics, 'spend' | 'requests'>) {
  return m.requests > 0 ? m.spend / m.requests : null;
}
