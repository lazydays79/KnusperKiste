// web-frontend.md §UI-Sprache: dates and numbers via Intl with locale 'de-DE'.

import { strings } from '../strings/de';

const dateFormatter = new Intl.DateTimeFormat('de-DE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const numberFormatter = new Intl.NumberFormat('de-DE');

/** Format a UTC ISO-8601 timestamp from the backend in local time, de-DE. */
export function formatLastChanged(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return dateFormatter.format(date);
}

export function formatTemperature(celsius: number): string {
  return `${numberFormatter.format(celsius)} ${strings.units.celsius}`;
}

export function formatDuration(minutes: number): string {
  return `${numberFormatter.format(minutes)} ${strings.units.minutes}`;
}

export function formatInteger(n: number): string {
  return numberFormatter.format(n);
}
