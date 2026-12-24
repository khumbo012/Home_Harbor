import type { TenantRequest } from "../types";

import { supabase } from "./client";

export async function tenantIntake(body: FormData | { action: 'copy' | 'revoke' | 'unit-copy' | 'unit-replace' | 'unit-revoke'; propertyId: string; tenantId?: string }, token?: string, retryKey?: string) {
  if (!supabase) throw new Error("Cloud connection unavailable.");
  const { data, error } = await supabase.functions.invoke("tenant-intake", {
    body, headers: token ? { "x-intake-token": token, ...(retryKey ? {"x-retry-key":retryKey} : {}) } : {},
  });
  if (error) {
    const detail = await error.context?.json?.().catch(() => null);
    throw new Error(detail?.error || "Could not connect. Please try again.");
  }
  if (!data || (token && data.submitted !== true)) throw new Error("Request not confirmed. Please contact the owner.");
  return data;
}

export async function loadTenantRequests(ownerId: string): Promise<TenantRequest[]> {
  if (!supabase) throw new Error("Supabase is not configured.");

  // Do not lose older, still-open requests when more than a page exists.
  const data = [];
  let includeJob = true;
  for (let offset=0; ; offset+=100) {
    const result = await supabase.from("tenant_requests")
      .select(includeJob ? "*,repair_jobs(state)" : "*")
      .eq("owner_id",ownerId)
      .order("created_at",{ascending:false})
      .order("id",{ascending:false})
      .range(offset,offset+99);
    if (includeJob && ["PGRST200","PGRST205"].includes(result.error?.code || "")) {
      includeJob=false;
      offset-=100;
      continue;
    }
    if (result.error) throw result.error;
    const page = result.data || [];
    data.push(...page);
    if (page.length < 100) break;
  }

  return (data || []).map((item) => ({
    id: item.id,
    ownerId: item.owner_id,
    propertyId: item.property_id,
    propertyName: item.property_name,
    unit: item.unit || "",
    tenantName: item.tenant_name || "",
    tenantEmail: item.tenant_email || "",
    tenantPhone: item.tenant_phone || "",
    title: item.title,
    description: item.description,
    urgency: item.urgency,
    permissionToEnter: Boolean(item.permission_to_enter),
    preferredTimes: item.preferred_times || "",
    status: item.status,
    fileName: item.file_name,
    filePath: item.file_path,
    mimeType: item.mime_type,
    createdAt: item.created_at,
    availabilityWindows: item.availability_windows || [],
    autoBookingConsent: item.auto_booking_consent === true,
    repairStatus: item.repair_jobs?.[0]?.state?.status || item.repair_jobs?.state?.status,
  })) as TenantRequest[];
}

export async function updateTenantRequestStatus(ownerId: string, requestId: string, status: TenantRequest["status"]) {
  if (!supabase) throw new Error("Supabase is not configured.");

  const repair = await supabase.from("repair_jobs").select("id").eq("request_id", requestId).maybeSingle();
  if (repair.error && !["PGRST205", "42P01"].includes(repair.error.code)) throw repair.error;
  if (repair.data) throw new Error("This repair is coordinated automatically. Use its scheduling and completion workflow.");

  const { data, error } = await supabase
    .from("tenant_requests")
    .update({ status })
    .eq("owner_id", ownerId)
    .eq("id", requestId)
    .select("id,status")
    .single();

  if (error) throw error;
  if (data?.id !== requestId || data.status !== status) throw new Error("Status change was not confirmed.");
}
