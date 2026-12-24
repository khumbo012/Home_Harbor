import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

export type { RepairWindow as WindowValue } from './models';
export { readWindows } from './forms';
export const repairInput = 'min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
export function AvailabilityFields({ minimum = 1, maximum = 6, required = true }: { minimum?: number; maximum?: number; required?: boolean }) {
  const [ids, setIds] = useState(() => Array.from({ length: minimum }, () => crypto.randomUUID()));
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return <fieldset className="space-y-3"><legend className="mb-2 text-sm font-semibold">Available arrival windows</legend>
    <p className="text-xs text-muted-foreground">Times are entered in {timezone}. Choose dates at least 24 hours from now. Each window may be up to 12 hours.</p>
    {ids.map((id, index) => <div key={id} className="flex items-end gap-2"><div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
      <label className="min-w-0 text-xs">Window {index + 1} start<input name="windowStart" type="datetime-local" required={required} className={`${repairInput} mt-1 min-w-0`} /></label>
      <label className="min-w-0 text-xs">End<input name="windowEnd" type="datetime-local" required={required} className={`${repairInput} mt-1 min-w-0`} /></label>
    </div>{ids.length > minimum && <button type="button" className="min-h-11 min-w-11 rounded-lg hover:bg-muted" aria-label={`Remove window ${index + 1}`} onClick={() => setIds(ids.filter(v => v !== id))}><Trash2 className="mx-auto h-4 w-4" /></button>}</div>)}
    {ids.length < maximum && <button type="button" onClick={() => setIds([...ids, crypto.randomUUID()])} className="flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><Plus className="h-4 w-4" />Add window</button>}
  </fieldset>;
}
