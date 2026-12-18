import type { PatientCard } from './card';

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayString(): string {
  return toDateString(new Date());
}

export function toDateTimeLocal(time: number): string {
  const d = new Date(time);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${toDateString(d)}T${hh}:${mm}`;
}

function dateStringToUTC(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Calendar days in ICU, counting the admission day as day 1 */
export function icuDays(admission: string, until: string): number {
  return (
    Math.round((dateStringToUTC(until) - dateStringToUTC(admission)) / 864e5) +
    1
  );
}

/** Days in ICU; frozen at the discharge date for discharged cards */
export function cardIcuDays(card: PatientCard, today: string): number | null {
  if (!card.admissionDate) return null;
  const until =
    card.status === 'discharged' && card.dischargeDate
      ? card.dischargeDate
      : today;
  return icuDays(card.admissionDate, until);
}

export function formatDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
}

/** e.g. "now", "5m ago", "3h ago", "2d ago" */
export function formatAgo(time: number, now: number): string {
  const mins = Math.max(0, Math.floor((now - time) / 60_000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
