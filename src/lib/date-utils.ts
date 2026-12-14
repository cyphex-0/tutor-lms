/**
 * Client- & server-safe calendar date utilities for `YYYY-MM-DD` strings.
 * All shifting and display formatting uses UTC calendar math so `@db.Date`
 * values never drift by ±1 day across timezones.
 */

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDateString(dateStr?: string | null): dateStr is string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() + 1 === m &&
    parsed.getUTCDate() === d
  );
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const base = isValidDateString(dateStr)
    ? new Date(`${dateStr}T00:00:00.000Z`)
    : new Date(`${getLocalDateString()}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return base.toISOString().slice(0, 10);
}

export function formatDisplayDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) {
    return dateStr;
  }
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}
