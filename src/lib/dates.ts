export const APP_TIMEZONE = "Europe/Madrid";

/**
 * Fecha local de la app (Europa/Madrid) en formato YYYY-MM-DD.
 */
export function todayISO(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Convierte un timestamp ISO a la fecha local de la app (YYYY-MM-DD).
 */
export function appDateOf(timestamp: string | Date): string {
  const date = typeof timestamp === "string" ? new Date(timestamp) : timestamp;
  if (Number.isNaN(date.getTime())) return "";
  return todayISO(date);
}

/**
 * Desplaza una fecha YYYY-MM-DD un número de días.
 */
export function shiftISO(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isoDaysAgo(days: number): string {
  return shiftISO(todayISO(), -days);
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    timeZone: APP_TIMEZONE,
  }).format(date);
}

export function formatLongDate(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: APP_TIMEZONE,
  }).format(date);
}

export function formatDateTime(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: APP_TIMEZONE,
  }).format(date);
}

/**
 * Límite inferior UTC para consultar "los últimos N días" en workouts.
 * La diferencia horaria con Madrid es como máximo de 2 h, suficiente para
 * este caso de uso personal.
 */
export function workoutsSinceISO(days: number): string {
  return `${isoDaysAgo(days)}T00:00:00.000Z`;
}
