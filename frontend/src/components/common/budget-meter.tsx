import { AlertOctagon, AlertTriangle, CheckCircle2, Infinity as InfinityIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatCurrency, formatPercent } from '@/lib/format';

export function budgetStatus(utilization: number | null) {
  if (utilization === null) return 'none' as const;
  if (utilization >= 1) return 'critical' as const;
  if (utilization >= 0.8) return 'warning' as const;
  return 'good' as const;
}

const STATUS = {
  none: { label: 'Kein Limit', icon: InfinityIcon, bar: 'bg-muted-foreground/30', text: 'text-muted-foreground' },
  good: { label: 'Im Rahmen', icon: CheckCircle2, bar: 'bg-brand', text: 'text-success' },
  warning: { label: 'Fast erreicht', icon: AlertTriangle, bar: 'bg-warning', text: 'text-warning' },
  critical: { label: 'Überschritten', icon: AlertOctagon, bar: 'bg-danger', text: 'text-danger' },
};

/** Fortschrittsbalken für Budgetauslastung – Status immer mit Icon + Text, nie nur Farbe. */
export function BudgetMeter({ spend, maxBudget, utilization, compact }: { spend: number; maxBudget: number | null; utilization: number | null; compact?: boolean }) {
  const status = budgetStatus(utilization);
  const s = STATUS[status];
  const Icon = s.icon;
  const pct = utilization === null ? 0 : Math.min(utilization, 1);

  return (
    <div className="min-w-40 space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium tabular">{formatCurrency(spend)}</span>
        <span className="text-xs text-muted-foreground tabular">
          {maxBudget === null ? 'ohne Limit' : `von ${formatCurrency(maxBudget)}`}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct * 100)}
        aria-label="Budgetauslastung"
      >
        <div className={cn('h-full rounded-full transition-[width] duration-700', s.bar)} style={{ width: `${pct * 100}%` }} />
      </div>
      {!compact && (
        <div className={cn('flex items-center gap-1 text-xs', s.text)}>
          <Icon className="size-3.5" />
          <span>{s.label}</span>
          {utilization !== null && <span className="text-muted-foreground tabular">· {formatPercent(utilization, 0)}</span>}
        </div>
      )}
    </div>
  );
}
