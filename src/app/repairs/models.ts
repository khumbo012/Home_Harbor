export const repairTrades = ['Plumbing', 'Electrical', 'HVAC', 'Appliance', 'General repairs'];

export interface RepairWindow { id: string; start: string; end: string }
export interface RepairAppointment { start: string; end: string; unattended?: boolean }
export interface RepairVendor { id: string; name: string; phone: string }
export interface RepairPreferences {
  trade: string;
  vendors: RepairVendor[];
  timezone: string;
  access: string;
  phone: string;
}
export interface OwnerRepairJob {
  id: string;
  next_tick?: string | null;
  state: {
    status: string;
    trade: string;
    timezone: string;
    assignment?: { vendor: RepairVendor } | null;
    appointment?: RepairAppointment | null;
    completion?: { photoPath: string; summary?: string } | null;
    history: { at: string; action: string; status: string }[];
  };
}
export interface DeliveryProblem { id: string; status: string; last_error?: string }
export interface RepairPortalJob {
  id: string;
  version: number;
  role: 'tenant' | 'vendor' | 'cancellation' | 'owner';
  status: string;
  title: string;
  description?: string;
  property: string;
  unit: string;
  timezone: string;
  windows: RepairWindow[];
  appointment?: RepairAppointment | null;
  proposal?: { windows: RepairWindow[]; expiresAt: string } | null;
  hasAccessDetails: boolean;
  unattendedAuthorized?: boolean;
  accessDetails?: string;
  tenantContact?: { name: string; phone: string };
  vendorName?: string;
  photoUrl?: string | null;
  summary?: string;
  closedAt?: string;
  cancellation?: { id: string; acknowledgedAt?: string | null; appointment: RepairAppointment } | null;
}
export type RepairFormMode = '' | 'availability' | 'propose';
export const repairError = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;
