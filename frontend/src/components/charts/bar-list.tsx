import { motion } from 'motion/react';
import { formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface BarListItem {
  id: string;
  label: string;
  value: number;
  secondary?: string;
}

/**
 * Rangliste mit horizontalen Balken (Größenvergleich). Eine Farbe für alle
 * Balken – die Länge trägt die Information, Werte stehen als Text daneben.
 */
export function BarList({ items, format, max, className, emptyText = 'Keine Daten im Zeitraum' }: { items: BarListItem[]; format: (v: number) => string; max?: number; className?: string; emptyText?: string }) {
  if (!items.length) return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  const top = max ?? Math.max(...items.map((i) => i.value), 0);
  const total = items.reduce((s, i) => s + i.value, 0);

  return (
    <ul className={cn('space-y-2.5', className)}>
      {items.map((item, idx) => {
        const width = top > 0 ? Math.max((item.value / top) * 100, item.value > 0 ? 1.5 : 0) : 0;
        return (
          <li key={item.id} className="group" title={`${item.label}: ${format(item.value)} (${formatPercent(total ? item.value / total : 0)})`}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium">{item.label}</span>
              <span className="shrink-0 tabular text-foreground">
                {format(item.value)}
                {item.secondary && <span className="ml-2 text-xs text-muted-foreground">{item.secondary}</span>}
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <motion.div
                className="h-full rounded-full bg-[var(--chart-1)] transition-opacity group-hover:opacity-80"
                initial={{ width: 0 }}
                animate={{ width: `${width}%` }}
                transition={{ duration: 0.6, delay: idx * 0.04, ease: 'easeOut' }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
