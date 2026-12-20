import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { BorderBeam } from '@/components/ui/border-beam';
import { cn } from '@/lib/utils';
import { formatPercent } from '@/lib/format';
import { AnimatedNumber } from './animated-number';

interface KpiCardProps {
  label: string;
  value: number | null;
  format: (v: number) => string;
  icon?: ReactNode;
  /** Relative Veränderung zum Vorzeitraum (0.12 = +12 %). */
  change?: number | null;
  /** true, wenn ein Anstieg negativ ist (z.B. Kosten, Fehler). */
  invertChange?: boolean;
  hint?: ReactNode;
  highlight?: boolean;
  className?: string;
  /** Zusätzlicher Inhalt unter der Kennzahl, z.B. ein Verlauf. */
  children?: ReactNode;
}

export function KpiCard({ label, value, format, icon, change, invertChange, hint, highlight, className, children }: KpiCardProps) {
  const hasChange = change !== null && change !== undefined && Number.isFinite(change);
  const up = hasChange && change! > 0.0005;
  const down = hasChange && change! < -0.0005;
  const good = invertChange ? down : up;
  const bad = invertChange ? up : down;

  return (
    <div
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md',
        highlight && 'bg-gradient-to-br from-card via-card to-[var(--surface-glow)]',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {icon && (
          <span className="grid size-9 place-items-center rounded-xl bg-accent text-brand [&_svg]:size-[18px]" aria-hidden>
            {icon}
          </span>
        )}
      </div>
      <p className={cn('mt-2 font-semibold tracking-tight', highlight ? 'text-3xl md:text-4xl' : 'text-2xl')}>
        {value === null ? '–' : <AnimatedNumber value={value} format={format} />}
      </p>
      <div className="mt-2 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        {hasChange && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium tabular',
              good && 'bg-success/12 text-success',
              bad && 'bg-danger/12 text-danger',
              !good && !bad && 'bg-muted text-muted-foreground',
            )}
            title="Veränderung gegenüber dem vorherigen, gleich langen Zeitraum"
          >
            {up ? <ArrowUpRight className="size-3.5" /> : down ? <ArrowDownRight className="size-3.5" /> : <Minus className="size-3.5" />}
            {formatPercent(Math.abs(change!))}
          </span>
        )}
        {hint && <span>{hint}</span>}
      </div>
      {children && <div className="-mx-2 mt-4 flex-1">{children}</div>}
      {highlight && <BorderBeam size={120} duration={10} colorFrom="var(--brand)" colorTo="var(--accent-brand)" />}
    </div>
  );
}
