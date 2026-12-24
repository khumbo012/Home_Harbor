export function calendarKey(date = new Date()) {
  return [date.getFullYear().toString().padStart(4, "0"), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function parseAppDate(value) {
  if (!value) return null;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  // Legacy entries include written month names. ISO dates belong to the local calendar.
  const date = new Date(dateOnly ? value + "T12:00:00" : value);
  if (!Number.isFinite(date.getTime()) || (dateOnly && calendarKey(date) !== value)) return null;
  return date;
}

export function dateInput(value) {
  const date = parseAppDate(value);
  return date ? calendarKey(date) : "";
}

function ordinal(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function daysUntil(value, today = new Date()) {
  const parsed = parseAppDate(value);
  return parsed ? ordinal(parsed) - ordinal(today) : null;
}
