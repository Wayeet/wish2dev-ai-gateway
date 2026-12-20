/**
 * Formatierung von Zahlen, Beträgen und Datumswerten. Locale und Währung
 * kommen aus dem Branding (configureFormat wird vom BrandingProvider gesetzt).
 */
let locale = 'de-DE';
let currency = 'USD';

export function configureFormat(opts: { locale: string; currency: string }) {
  locale = opts.locale;
  currency = opts.currency;
}

export function formatCurrency(value: number | null | undefined, opts: { precise?: boolean } = {}) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  const abs = Math.abs(value);
  const digits = opts.precise ? (abs < 0.01 && abs > 0 ? 4 : 2) : abs >= 1000 ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Preis pro 1 Mio. Tokens – kleine Werte mit mehr Nachkommastellen. */
export function formatPrice(value: number | null | undefined) {
  if (value === null || value === undefined) return '–';
  if (value === 0) return formatCurrency(0, { precise: true });
  const digits = value < 0.1 ? 4 : value < 10 ? 2 : 2;
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: digits, minimumFractionDigits: 2 }).format(value);
}

export function formatNumber(value: number | null | undefined, digits = 0) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
}

export function formatCompact(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatPercent(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits }).format(value);
}

export function formatDuration(ms: number | null | undefined) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '–';
  if (ms < 1000) return `${formatNumber(ms)} ms`;
  return `${formatNumber(ms / 1000, 2)} s`;
}

export function formatDate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) {
  if (!iso) return '–';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return Number.isNaN(d.getTime()) ? '–' : new Intl.DateTimeFormat(locale, opts).format(d);
}

export function formatDateTime(iso: string | null | undefined) {
  return formatDate(iso, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatShortDate(iso: string) {
  return formatDate(iso, { day: '2-digit', month: '2-digit' });
}

const DURATION_LABELS: Record<string, string> = {
  '1d': 'täglich',
  '24h': 'täglich',
  '7d': 'wöchentlich',
  '1w': 'wöchentlich',
  '30d': 'alle 30 Tage',
  '1mo': 'monatlich',
};

export function formatBudgetDuration(duration: string | null | undefined) {
  if (!duration) return 'kein Reset';
  if (DURATION_LABELS[duration]) return DURATION_LABELS[duration];
  const m = /^(\d+)(s|m|h|d|w|mo)$/.exec(duration);
  if (!m) return duration;
  const unit = { s: 'Sek.', m: 'Min.', h: 'Std.', d: 'Tage', w: 'Wochen', mo: 'Monate' }[m[2]];
  return `alle ${m[1]} ${unit}`;
}

export function delta(current: number, previous: number | null | undefined) {
  if (previous === null || previous === undefined) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / previous;
}
