import { useEffect, useState } from 'react';
import { lastDays, type DateRange } from '@/components/common/date-range-picker';

const KEY = 'ai-gateway-range';

/** Gemeinsamer Zeitraum für Dashboard und Nutzung (bleibt in der Sitzung erhalten). */
export function useDateRange(): [DateRange, (r: DateRange) => void] {
  const [range, setRange] = useState<DateRange>(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as DateRange | null;
      if (stored?.preset?.endsWith('d')) return lastDays(Number.parseInt(stored.preset, 10));
      if (stored?.start && stored.end) return stored;
    } catch {
      /* ignorieren */
    }
    return lastDays(30);
  });
  useEffect(() => sessionStorage.setItem(KEY, JSON.stringify(range)), [range]);
  return [range, setRange];
}
