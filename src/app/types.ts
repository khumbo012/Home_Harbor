export type Tab = "dashboard" | "tenants" | "more" | "repairs" | "properties" | "tasks" | "documents" | "settings";
export type ModalKind = "property" | "tenant" | "maintenance" | "task" | "document" | null;

export type EditableRecord =
  | { kind: "property"; item: Property }
  | { kind: "tenant"; item: Tenant }
  | { kind: "maintenance"; item: MaintenanceItem }
  | { kind: "task"; item: TaskItem }
  | { kind: "document"; item: DocItem }
  | null;

export interface Property {
  id: string;
  name: string;
  address: string;
  city: string;
  units: number;
  imageUrl: string;
  propertyType?: string;
}

export interface LeaseEntry {
  id:string;
  choice:string;
  apply:boolean;
  start:string;
  end:string;
  rent:string;
  note:string;
}
export interface Tenant {
  history?: (LeaseEntry & {recordedOn:string; previous: Pick<Tenant,"leaseStart"|"leaseEnd"|"rent"|"status"|"propertyId"|"unit">})[];
  id: string;
  name: string;
  phone: string;
  email: string;
  propertyId: string;
  unit: string;
  rent: number;
  leaseStart: string;
  leaseEnd: string;
  status: "active" | "expiring" | "expired";
  notes: string;
}

export interface MaintenanceItem {
  assetId?:string;
  id: string;
  title: string;
  description: string;
  propertyId: string;
  unit: string;
  tenantName: string;
  status: "open" | "in-progress" | "resolved";
  priority: "low" | "medium" | "high";
  date: string;
  vendor: string;
}

export interface TenantRequest {
  id: string;
  ownerId: string;
  propertyId: string;
  propertyName?: string | null;
  unit: string;
  tenantName: string;
  tenantEmail: string;
  tenantPhone: string;
  title: string;
  description: string;
  urgency: "low" | "medium" | "high";
  permissionToEnter: boolean;
  preferredTimes: string;
  status: "open" | "in-progress" | "resolved";
  fileName?: string | null;
  filePath?: string | null;
  mimeType?: string | null;
  createdAt: string;
  availabilityWindows?: { id: string; start: string; end: string }[];
  autoBookingConsent?: boolean;
  repairStatus?: string;
}

export interface TaskItem {
  assetId?:string;
  repeat?:string;
  basis?:"schedule"|"completion";
  anchorDay?:number;
  series?:string;
  ordinal?:number;
  completedOn?:string;
  completionNote?:string;
  skipped?:number;
  notes?:string;
  unit?:string;
  id: string;
  title: string;
  type: "lease" | "inspection" | "maintenance" | "financial" | "reminder";
  propertyId: string;
  dueDate: string;
  status: "pending" | "done";
  priority: "low" | "medium" | "high";
}

export interface DocItem {
  expiry?:string;unit?:string;amount?:string;notes?:string;repairId?:string;
  assetId?:string;
  id: string;
  name: string;
  type: "lease" | "inspection" | "warranty" | "invoice" | "manual" | "receipt" | "application" | "other";
  propertyId: string;
  tenantName: string;
  date: string;
  size: string;
  fileName?: string;
  filePath?: string;
  mimeType?: string;
  uploadedAt?: string;
}

export interface ActivityItem {
  id: string;
  at: string;
  title: string;
  detail: string;
  outcome: string;
  tone: "success" | "warning" | "urgent" | "neutral";
  tab: Tab;
  propertyId?: string;
}

export type Asset = {
  id:string;propertyId:string;name:string;category:string;units:string;location:string;
  manufacturer:string;model:string;serial:string;installed:string;warranty:string;notes:string;
  status:"Active"|"Out of service"|"Archived"|"Replaced"; predecessor?:string;created:string;
};
export type ServiceRecord = {
  id:string;assetId:string;date:string;type:string;work:string;vendor:string;cost:string;
  documentId:string;taskId:string;repairId:string;
};
export type Contractor = {id:string;name:string;trade:string;phone:string;email:string;propertyId:string;notes:string};
export interface AppData {
  assets?:Asset[];
  services?:ServiceRecord[];
  contractors?:Contractor[];
  readAlerts?:string[];
  preferences?:Record<string,string|boolean>;
  setupDismissed?:boolean;

  formerTenants?: (Tenant & {movedOutOn:string})[];
  properties: Property[];
  tenants: Tenant[];
  maintenance: MaintenanceItem[];
  tasks: TaskItem[];
  docs: DocItem[];
  activity: ActivityItem[];
}

export interface AppProfile {
  name: string;
  email: string;
  portfolioName: string;
}

export interface OnboardingSetup {
  profile: AppProfile;
  mode: "fresh";
  tenant?: Pick<Tenant,"name"|"phone"|"email"|"unit"|"leaseStart"|"leaseEnd"|"rent">;
  property?: {
    imageUrl?: string;
    propertyType: string;
    name: string;
    address: string;
    city: string;
    units: number;
  };
}

export interface ReminderItem {
  id: string;
  title: string;
  detail: string;
  severity: "high" | "medium" | "low";
  tab: Tab;
}

export interface FeedbackItem {
  type: "bug" | "idea" | "question" | "other";
  message: string;
  email?: string;
  page?: string;
}

export interface AnalyticsSummary {
  totalEvents: number;
  lastEventAt: string | null;
  topEvents: { name: string; count: number }[];
}
