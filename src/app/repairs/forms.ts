import type { RepairWindow } from './models';

export function readWindows(form: FormData): RepairWindow[] {
  const starts = form.getAll('windowStart'), ends = form.getAll('windowEnd');
  return starts.map((start, i) => ({ id: crypto.randomUUID(), start: new Date(String(start)).toISOString(), end: new Date(String(ends[i])).toISOString() }));
}
