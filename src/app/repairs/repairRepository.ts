import { supabase } from '../services';
import { repairApi } from './api';
import type { DeliveryProblem, OwnerRepairJob, RepairPortalJob, RepairPreferences } from './models';

function cloud() {
  if (!supabase) throw new Error('Cloud connection is not configured.');
  return supabase;
}
async function ownerId() {
  const { data: { user }, error } = await cloud().auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('Sign in to configure vendors.');
  return user.id;
}
export async function loadRepairPreferences(propertyId: string, trade: string): Promise<RepairPreferences> {
  const client = cloud(), owner = await ownerId();
  const { data, error } = await client.from('repair_settings').select('*').eq('owner_id', owner).eq('property_id', propertyId).eq('trade', trade).maybeSingle();
  if (error) throw error;
  const property = await client.from('repair_properties').select('*').eq('owner_id', owner).eq('property_id', propertyId).maybeSingle();
  if (property.error) throw property.error;
  return { trade, vendors: data?.vendors || [], access: property.data?.access_details || '', phone: property.data?.owner_phone || '', timezone: property.data?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone };
}
export async function saveRepairPreferences(propertyId: string, preferences: RepairPreferences) {
  const client = cloud(), owner = await ownerId();
  const shared = { owner_id: owner, property_id: propertyId, timezone: preferences.timezone, access_details: preferences.access, owner_phone: preferences.phone };
  const property = await client.from('repair_properties').upsert(shared);
  if (property.error) throw property.error;
  const { error } = await client.from('repair_settings').upsert({ ...shared, trade: preferences.trade, vendors: preferences.vendors });
  if (error) throw error;
}
export async function loadOwnerRepair(requestId: string): Promise<{ job: OwnerRepairJob | null; outbox: DeliveryProblem[] }> {
  const client = cloud();
  const { data, error } = await client.from('repair_jobs').select('*').eq('request_id', requestId).maybeSingle();
  if (error) throw error;
  if (!data) return { job: null, outbox: [] };
  const delivery = await client.from('repair_outbox').select('id,status,last_error').eq('job_id', data.id).in('status', ['unknown', 'failed']);
  if (delivery.error) throw delivery.error;
  return { job: data as OwnerRepairJob, outbox: delivery.data || [] };
}
export async function approveRepairDispatch(requestId: string, trade: string) {
  await repairApi('approve', { requestId, trade });
  return loadOwnerRepair(requestId);
}
export async function loadRepairPhoto(path: string) {
  const { data, error } = await cloud().storage.from('repair-photos').createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}
export const loadRepairPortal = (token: string) => repairApi<RepairPortalJob>('view', { token });
export const performRepairAction = (token: string, version: number, action: string, payload: Record<string, unknown>) =>
  repairApi<RepairPortalJob>(action, { token, version, payload });

export async function submitRepairCompletion(token: string, version: number, photo: File, summary: string) {
  if (!photo?.size || photo.size > 10 * 1024 * 1024) throw new Error('Choose an after photo smaller than 10 MB.');
  const upload = await repairApi<{ path: string; token: string }>('upload_photo', { token, mimeType: photo.type });
  const { error } = await cloud().storage.from('repair-photos').uploadToSignedUrl(upload.path, upload.token, photo, { contentType: photo.type });
  if (error) throw error;
  return performRepairAction(token, version, 'complete', { photoPath: upload.path, summary });
}
