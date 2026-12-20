import { CalendarRange, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/animate-ui/components/radix/dropdown-menu';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';

export interface DateRange {
  start: string;
  end: string;
  preset?: string;
}

const iso = (d: Date) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

export function lastDays(days: number): DateRange {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - (days - 1));
  return { start: iso(start), end: iso(end), preset: `${days}d` };
}

const PRESETS: { id: string; label: string; range: () => DateRange }[] = [
  { id: '7d', label: 'Letzte 7 Tage', range: () => lastDays(7) },
  { id: '30d', label: 'Letzte 30 Tage', range: () => lastDays(30) },
  { id: '90d', label: 'Letzte 90 Tage', range: () => lastDays(90) },
  {
    id: 'month',
    label: 'Dieser Monat',
    range: () => {
      const now = new Date();
      return { start: iso(new Date(now.getFullYear(), now.getMonth(), 1)), end: iso(now), preset: 'month' };
    },
  },
  {
    id: 'last-month',
    label: 'Letzter Monat',
    range: () => {
      const now = new Date();
      return {
        start: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        end: iso(new Date(now.getFullYear(), now.getMonth(), 0)),
        preset: 'last-month',
      };
    },
  },
];

export function DateRangePicker({ value, onChange }: { value: DateRange; onChange: (r: DateRange) => void }) {
  const preset = PRESETS.find((p) => p.id === value.preset);
  const label = preset?.label ?? `${formatDate(value.start)} – ${formatDate(value.end)}`;
  const today = iso(new Date());

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="gap-2 rounded-full bg-card">
            <CalendarRange className="size-4 text-brand" />
            <span>{label}</span>
            <ChevronDown className="size-4 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>Zeitraum</DropdownMenuLabel>
          {PRESETS.map((p) => (
            <DropdownMenuItem key={p.id} onSelect={() => onChange(p.range())}>
              {p.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <div className="grid gap-2 p-2 text-xs" onKeyDown={(e) => e.stopPropagation()}>
            <span className="font-medium text-muted-foreground">Benutzerdefiniert</span>
            <label className="grid gap-1">
              <span>Von</span>
              <input
                type="date"
                className="h-8 rounded-md border bg-background px-2 text-sm"
                value={value.start}
                max={value.end}
                onChange={(e) => e.target.value && onChange({ start: e.target.value, end: value.end })}
              />
            </label>
            <label className="grid gap-1">
              <span>Bis</span>
              <input
                type="date"
                className="h-8 rounded-md border bg-background px-2 text-sm"
                value={value.end}
                min={value.start}
                max={today}
                onChange={(e) => e.target.value && onChange({ start: value.start, end: e.target.value })}
              />
            </label>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
