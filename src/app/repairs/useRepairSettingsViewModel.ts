import { useEffect, useState } from 'react';
import { repairError, repairTrades, type RepairVendor } from './models';
import { loadRepairPreferences, saveRepairPreferences } from './repairRepository';
import { useRepairScope } from './useRepairScope';

export function useRepairSettingsViewModel(propertyId: string) {
  const [trade, setTrade] = useState(repairTrades[0]);
  const [vendors, setVendors] = useState<RepairVendor[]>([]);
  const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [access, setAccess] = useState(''), [phone, setPhone] = useState('');
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  const scope = useRepairScope(`${propertyId}:${trade}`);
  useEffect(() => {
    const revision = ++scope.revision;
    setLoading(true); setBusy(false); setMessage('');
    loadRepairPreferences(propertyId, trade).then(preferences => {
      if (!scope.active || scope.revision !== revision) return;
      setVendors(preferences.vendors); setAccess(preferences.access); setPhone(preferences.phone); setTimezone(preferences.timezone);
    }).catch(e => { if (scope.active && scope.revision === revision) setMessage(repairError(e, 'Could not load vendor preferences.')); })
      .finally(() => { if (scope.active && scope.revision === revision) setLoading(false); });
  }, [propertyId, trade, scope]);

  async function save() {
    if (scope.pending || loading) return;
    scope.pending = true; setBusy(true); setMessage('');
    try {
      new Intl.DateTimeFormat('en', { timeZone: timezone }).format();
      if (!vendors.length) throw new Error('Add at least one vendor.');
      if (![phone, ...vendors.map(v => v.phone)].every(p => /^\+[1-9]\d{7,14}$/.test(p))) throw new Error('Use phone numbers with country code, such as +15551234567.');
      await saveRepairPreferences(propertyId, { trade, vendors, timezone, access, phone });
      if (scope.active) setMessage('Vendor preferences saved. Existing dispatches keep their approved vendor list.');
    } catch (e) { if (scope.active) setMessage(repairError(e, 'Could not save vendors.')); }
    finally { scope.pending = false; if (scope.active) setBusy(false); }
  }
  const move = (index: number, delta: number) => setVendors(current => {
    if (index < 0 || index >= current.length || index + delta < 0 || index + delta >= current.length) return current;
    const next = [...current]; [next[index], next[index + delta]] = [next[index + delta], next[index]]; return next;
  });
  const updateVendor = (id: string, patch: Partial<Pick<RepairVendor, 'name' | 'phone'>>) => setVendors(current => current.map(v => v.id === id ? { ...v, ...patch } : v));
  const addVendor = () => setVendors(current => [...current, { id: crypto.randomUUID(), name: '', phone: '' }]);
  const removeVendor = (id: string) => setVendors(current => current.filter(v => v.id !== id));
  return { trades: repairTrades, trade, setTrade, vendors, timezone, setTimezone, access, setAccess, phone, setPhone, message, busy, loading, save, move, updateVendor, addVendor, removeVendor };
}
