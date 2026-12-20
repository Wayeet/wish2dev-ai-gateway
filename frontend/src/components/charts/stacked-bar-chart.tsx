import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDate, formatShortDate } from '@/lib/format';
import { axisProps, ChartLegend, ChartTooltipBox } from './chart-tooltip';

export interface StackSeries {
  key: string;
  label: string;
  color: string;
}

interface StackedBarChartProps {
  data: ({ date: string } & Record<string, number | string>)[];
  series: StackSeries[];
  format: (v: number) => string;
  formatAxis?: (v: number) => string;
  height?: number;
  totalLabel?: string;
}

/**
 * Gestapelte Tagesbalken. Segmente sind durch eine 2px-Lücke in Flächenfarbe
 * getrennt; nur das oberste Segment hat abgerundete Enden.
 */
export function StackedBarChart({ data, series, format, formatAxis, height = 280, totalLabel = 'Gesamt' }: StackedBarChartProps) {
  return (
    <div className="space-y-3">
      <ChartLegend items={series.map((s) => ({ label: s.label, color: s.color }))} />
      <div style={{ height }} role="img" aria-label={`Gestapelte Werte pro Tag: ${series.map((s) => s.label).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="date" {...axisProps} tickFormatter={formatShortDate} minTickGap={24} />
            <YAxis {...axisProps} width={64} tickFormatter={(v: number) => (formatAxis ?? format)(v)} />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as Record<string, number>;
                const total = series.reduce((s, x) => s + (Number(row[x.key]) || 0), 0);
                return (
                  <ChartTooltipBox
                    title={formatDate(String(label), { weekday: 'short', day: '2-digit', month: 'long' })}
                    rows={[...series]
                      .reverse()
                      .map((s) => ({ label: s.label, value: format(Number(row[s.key]) || 0), color: s.color }))}
                    footer={
                      <span className="flex justify-between gap-4">
                        <span>{totalLabel}</span>
                        <span className="font-medium text-foreground tabular">{format(total)}</span>
                      </span>
                    }
                  />
                );
              }}
            />
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId="stack"
                fill={s.color}
                stroke="var(--card)"
                strokeWidth={1}
                radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
                maxBarSize={32}
                animationDuration={700}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
