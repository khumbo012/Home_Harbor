import { Calendar, CheckSquare, ClipboardList, DollarSign, Wrench } from "lucide-react";
import { statusLabels } from "../repairs/api";
import { repairGroup } from "../repairs/repairPresentation.mjs";
import type { AppData, EditableRecord, MaintenanceItem, Tab, TaskItem, Tenant, TenantRequest } from "../types";
import { daysUntil, formatReminderTiming, propertyName } from "../utils";


export function maintenanceNextAction(item: MaintenanceItem) {
  if (item.status === "resolved") return "Handled. Keep the receipt or vendor note attached.";
  if (item.status === "in-progress") return item.vendor ? `Waiting on ${item.vendor}.` : "Add the vendor or mark resolved when finished.";
  return item.priority === "high" ? "Assign a vendor or contact the tenant today." : "Decide who owns the next follow-up.";
}

export function leaseNextAction(tenant: Tenant) {
  return tenant.status === "expired" ? "Contact tenant and document the decision." : "Send renewal terms or add a renewal task.";
}

export type DashboardAction = {
  id: string;
  kind: "maintenance" | "lease" | "task";
  title: string;
  meta: string;
  detail: string;
  reason: string;
  status: string;
  cta: string;
  score: number;
  tone: "urgent" | "warning" | "success" | "neutral";
  icon: typeof Wrench;
  tab: Tab;
  propertyId?: string;
  requestId?: string;
  record?: NonNullable<EditableRecord>;
};

export function taskActionLabel(task: TaskItem) {
  if (task.type === "lease") return "Review lease";
  if (task.type === "inspection") return "View inspection";
  if (task.type === "maintenance") return "Review work";
  if (task.type === "financial") return "Review renewal";
  return "Open task";
}

export function tenantRequestNextAction(request: TenantRequest) {
  if (request.repairStatus) return statusLabels[request.repairStatus] || request.repairStatus;
  if (request.status === "resolved") return "Resolved. Keep the request for your records.";
  if (request.status === "in-progress") return "In progress. Follow up with the tenant when the work is complete.";
  return request.permissionToEnter ? "Assign a vendor or schedule the repair." : "Contact the tenant before sending someone.";
}

export function buildDashboardActions(data: AppData, tenantRequests: TenantRequest[] = []): DashboardAction[] {
  const tenantRequestActions = tenantRequests
    .filter((request) => repairGroup(request) === "decision")
    .map((request) => ({
      id: `tenant-request-${request.id}`,
      kind: "maintenance" as const,
      title: request.title,
      meta: `${request.propertyName || propertyName(data, request.propertyId)}${request.unit ? ` - ${request.unit}` : ""}${request.tenantName ? ` - ${request.tenantName}` : ""}`,
      detail: tenantRequestNextAction(request),
      reason: request.urgency === "high" ? "Tenant marked urgent" : ["owner_review", "callback_disputed"].includes(request.repairStatus || "") ? "Owner decision required" : "Tenant waiting",
      status: request.urgency === "high" ? "Urgent" : ["owner_review", "callback_disputed"].includes(request.repairStatus || "") ? "Owner action" : request.repairStatus ? statusLabels[request.repairStatus] : request.status === "open" ? "Owner action" : "In progress",
      cta: "Review request",
      score: (request.urgency === "high" ? 105 : request.urgency === "medium" ? 70 : 38) + (request.status === "open" || ["owner_review", "callback_disputed"].includes(request.repairStatus || "") ? 25 : 0),
      tone: request.urgency === "high" ? "urgent" as const : "warning" as const,
      icon: Wrench,
      tab: "properties" as const,
      propertyId: request.propertyId,
      requestId: request.id,
    }));

  const maintenanceActions = data.maintenance
    .filter((item) => item.status !== "resolved")
    .map((item) => ({
      id: `maintenance-${item.id}`,
      record: {kind:"maintenance" as const, item},
      kind: "maintenance" as const,
      title: item.status === "in-progress" ? `Check ${item.title.toLowerCase()}` : item.title,
      meta: `${propertyName(data, item.propertyId)}${item.unit ? ` - ${item.unit}` : ""}${item.tenantName ? ` - ${item.tenantName}` : ""}`,
      detail: maintenanceNextAction(item),
      reason: item.priority === "high" ? "High priority maintenance" : item.status === "open" ? "Needs owner decision" : "In progress",
      status: item.priority === "high" ? "Urgent" : item.status === "open" ? "Owner action" : "Waiting",
      cta: item.vendor ? "Review request" : "Assign vendor",
      score: (item.priority === "high" ? 100 : item.priority === "medium" ? 55 : 25) + (item.status === "open" ? 20 : 0),
      tone: item.priority === "high" ? "urgent" as const : "warning" as const,
      icon: Wrench,
      tab: "properties" as const,
      propertyId: item.propertyId,
    }));

  const leaseActions = data.tenants
    .map((tenant) => ({ tenant, days: daysUntil(tenant.leaseEnd) }))
    .filter(({ tenant, days }) => tenant.status !== "active" || (days !== null && days <= 45))
    .map(({ tenant, days }) => ({
      id: `lease-${tenant.id}`,
      record: {kind:"tenant" as const, item:tenant},
      kind: "lease" as const,
      title: `${tenant.status === "expired" ? "Resolve" : "Renew"} ${tenant.name}'s lease`,
      meta: `${propertyName(data, tenant.propertyId)} - ${tenant.unit}`,
      detail: leaseNextAction(tenant),
      reason: days === null ? "Lease date needs review" : formatReminderTiming(days),
      status: tenant.status === "expired" || (days !== null && days <= 14) ? "Urgent" : "Upcoming",
      cta: "Review lease",
      score: tenant.status === "expired" ? 95 : days === null ? 45 : days <= 14 ? 85 : days <= 30 ? 62 : 38,
      tone: tenant.status === "expired" || (days !== null && days <= 14) ? "urgent" as const : "warning" as const,
      icon: Calendar,
      tab: "tasks" as const,
      propertyId: tenant.propertyId,
    }));

  const taskActions = data.tasks
    .filter((task) => task.status === "pending")
    .map((task) => {
      const days = daysUntil(task.dueDate);
      const overdue = days !== null && days < 0;
      const soon = days === null || days <= 14;
      return {
        id: `task-${task.id}`,
        record: {kind:"task" as const, item:task},
        kind: "task" as const,
        title: task.title,
        meta: `${propertyName(data, task.propertyId)} - ${task.type}`,
        detail: `${taskActionLabel(task)} before this leaves your active queue.`,
        reason: formatReminderTiming(days),
        status: overdue || task.priority === "high" ? "Urgent" : soon ? "Upcoming" : "Planned",
        cta: taskActionLabel(task),
        score: (overdue ? 82 : soon ? 44 : 12) + (task.priority === "high" ? 30 : task.priority === "medium" ? 12 : 0),
        tone: overdue || task.priority === "high" ? "urgent" as const : soon ? "warning" as const : "neutral" as const,
        icon: task.type === "inspection" ? ClipboardList : task.type === "maintenance" ? Wrench : task.type === "financial" ? DollarSign : CheckSquare,
        tab: "tasks" as const,
        propertyId: task.propertyId || undefined,
      };
    });

  return [...tenantRequestActions, ...maintenanceActions, ...leaseActions, ...taskActions].sort((a, b) => b.score - a.score);
}

export function needsDecision(a: DashboardAction) {
  return a.tone === "urgent" || (a.kind === "maintenance" &&
    !(a.record?.kind === "maintenance" && a.record.item.status === "in-progress")) ||
    (a.kind === "task" && a.reason === formatReminderTiming(0));
}
