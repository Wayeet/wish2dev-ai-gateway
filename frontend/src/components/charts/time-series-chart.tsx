import { useId } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useBranding } from '@/providers/branding-provider';
import { formatDate, formatShortDate } from '@/lib/format';
import { axisProps, ChartTooltipBox } from './chart-tooltip';

interface TimeSeriesChartProps<T extends { date: string }> {
  data: T[];
  value: (row: T) => number;
  format: (v: number) => string;
  formatAxis?: (v: number) => string;
  label: string;
  variant?: 'area' | 'bar';
  height?: number;
  colorIndex?: number;
}

/** Ein Messwert über die Zeit – Fläche (Trend) oder Balken (Tageswerte). */
export function TimeSeriesChart<T extends { date: string }>({
  data,
  value,
  format,
  formatAxis,
  label,
  variant = 'area',
  height = 260,
  colorIndex = 0,
}: TimeSeriesChartProps<T>) {
  const { chartColors } = useBranding();
  const color = chartColors[colorIndex % chartColors.length];
  const gradientId = useId().replace(/:/g, '');
  const rows = data.map((d) => ({ date: d.date, v: value(d) }));

  const tooltip = (
    <Tooltip
      cursor={variant === 'area' ? { stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' } : { fill: 'var(--muted)', opacity: 0.6 }}
      content={({ active, payload }) => {
        if (!active || !payload?.length) return null;
        const row = payload[0].payload as { date: string; v: number };
        return <ChartTooltipBox title={formatDate(row.date, { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' })} rows={[{ label, value: format(row.v), color }]} />;
      }}
    />
  );

  const common = (
    <>
      <CartesianGrid vertical={false} stroke="var(--grid)" />
      <XAxis dataKey="date" {...axisProps} tickFormatter={formatShortDate} minTickGap={24} />
      <YAxis {...axisProps} width={64} tickFormatter={(v: number) => (formatAxis ?? format)(v)} />
      {tooltip}
    </>
  );

  return (
    <div style={{ height }} role="img" aria-label={`${label} pro Tag`}>
      <ResponsiveContainer width="100%" height="100%">
        {variant === 'area' ? (
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            {common}
            <Area
              type="monotone"
              dataKey="v"
              stroke={color}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              activeDot={{ r: 5, stroke: 'var(--card)', strokeWidth: 2, fill: color }}
              animationDuration={700}
            />
          </AreaChart>
        ) : (
          <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
            {common}
            <Bar dataKey="v" fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={700} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
