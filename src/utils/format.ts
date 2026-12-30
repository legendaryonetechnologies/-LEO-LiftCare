import { format, parseISO, isValid, differenceInCalendarDays } from 'date-fns';

export function formatCurrency(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.round(safe * 100) / 100);
  return `${symbol}${formatted}`;
}

export function formatDate(
  iso: string | undefined,
  pattern: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy' = 'dd MMM yyyy'
): string {
  if (!iso) return '—';
  const d = parseISO(iso);
  if (!isValid(d)) return iso;
  return format(d, pattern);
}

export function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—';
  const d = parseISO(iso);
  if (!isValid(d)) return iso;
  return format(d, 'dd MMM yyyy, hh:mm a');
}

export function daysUntil(iso: string | undefined, referenceDate = new Date()): number | null {
  if (!iso) return null;
  const d = parseISO(iso);
  if (!isValid(d)) return null;
  return differenceInCalendarDays(d, referenceDate);
}

export function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function safeCsvValue(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes('"') || s.includes(',') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
