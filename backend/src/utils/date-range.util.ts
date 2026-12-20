import { HttpError } from './http-error.util.js';
import { defaultRange } from '../services/usage.service.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 366;

/** Liest `start`/`end` (YYYY-MM-DD) aus der Query und validiert den Zeitraum. */
export function parseDateRange(query: Record<string, unknown>, fallbackDays = 30): { start: string; end: string } {
  const fallback = defaultRange(fallbackDays);
  const start = typeof query.start === 'string' && query.start ? query.start : fallback.start;
  const end = typeof query.end === 'string' && query.end ? query.end : fallback.end;
  if (!DATE_RE.test(start) || !DATE_RE.test(end)) {
    throw HttpError.badRequest('Datum muss im Format YYYY-MM-DD angegeben werden');
  }
  const s = Date.parse(`${start}T00:00:00Z`);
  const e = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(s) || Number.isNaN(e)) throw HttpError.badRequest('Ungültiges Datum');
  if (s > e) throw HttpError.badRequest('Das Startdatum liegt nach dem Enddatum');
  if ((e - s) / 86_400_000 > MAX_RANGE_DAYS) {
    throw HttpError.badRequest(`Der Zeitraum darf höchstens ${MAX_RANGE_DAYS} Tage umfassen`);
  }
  return { start, end };
}
