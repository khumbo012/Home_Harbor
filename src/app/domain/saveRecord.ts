import type { AppData, DocItem, EditableRecord, MaintenanceItem, ModalKind, TaskItem, Tenant } from "../types";
import { preserveTerm } from "../schedules.mjs";
import { propertyName, uid } from "../utils";
import { withActivity } from "./activity";
import { maintenanceNextAction } from "./attention";

export function saveRecord(
  current: AppData,
  kind: NonNullable<ModalKind>,
  payload: Record<string, FormDataEntryValue>,
  editing: EditableRecord,
  uploadedDocPatch: Partial<DocItem> = {},
): AppData {
  if (kind === "property") {
    const previous = editing?.kind === "property" ? editing.item : null;
    const imageUrl = String(payload.imageUrl || "").trim();
    const nextProperty = { ...previous, propertyType:String(payload.propertyType || ""), id: previous?.id || uid("p"), name: String(payload.name), address: String(payload.address), city: String(payload.city), units: Number(payload.units || 1), imageUrl };
    return withActivity(
      { ...current, properties: previous ? current.properties.map((property) => property.id === previous.id ? nextProperty : property) : [...current.properties, nextProperty] },
      { title: previous ? "Property updated" : "Property added", detail: nextProperty.name, outcome: previous ? "Changes saved to the portfolio" : "Property is ready for tenants, tasks, maintenance, and documents", tone: "success", tab: "properties", propertyId: nextProperty.id },
    );
  }
  if (kind === "tenant") {
    const previous = editing?.kind === "tenant" ? editing.item : null;
    const nextTenant = preserveTerm(previous, { ...previous, id: previous?.id || uid("t"), name: String(payload.name), phone: String(payload.phone || ""), email: String(payload.email || ""), propertyId: String(payload.propertyId), unit: String(payload.unit), rent: Number(payload.rent || 0), leaseStart: String(payload.leaseStart), leaseEnd: String(payload.leaseEnd), status: payload.status as Tenant["status"], notes: String(payload.notes || "") }, uid("lease"));
    return withActivity(
      { ...current, tenants: previous ? current.tenants.map((tenant) => tenant.id === previous.id ? nextTenant : tenant) : [...current.tenants, nextTenant] },
      { title: previous ? "Tenant updated" : "Tenant added", detail: `${nextTenant.name} at ${propertyName(current, nextTenant.propertyId)} - ${nextTenant.unit}`, outcome: nextTenant.status === "expiring" ? "Lease renewal now appears in attention items" : "Tenant record is saved and linked to the property", tone: nextTenant.status === "expiring" || nextTenant.status === "expired" ? "warning" : "success", tab: "properties", propertyId: nextTenant.propertyId },
    );
  }
  if (kind === "maintenance") {
    const previous = editing?.kind === "maintenance" ? editing.item : null;
    const nextMaintenance = { assetId:String(payload.assetId||""),id: previous?.id || uid("m"), title: String(payload.title), description: String(payload.description), propertyId: String(payload.propertyId), unit: String(payload.unit || ""), tenantName: String(payload.tenantName || ""), status: payload.status as MaintenanceItem["status"], priority: payload.priority as MaintenanceItem["priority"], date: String(payload.date), vendor: String(payload.vendor || "") };
    return withActivity(
      { ...current, maintenance: previous ? current.maintenance.map((item) => item.id === previous.id ? nextMaintenance : item) : [...current.maintenance, nextMaintenance] },
      { title: previous ? "Maintenance updated" : "Maintenance logged", detail: `${nextMaintenance.title} at ${propertyName(current, nextMaintenance.propertyId)}`, outcome: maintenanceNextAction(nextMaintenance), tone: nextMaintenance.status === "resolved" ? "success" : nextMaintenance.priority === "high" ? "urgent" : "warning", tab: "properties", propertyId: nextMaintenance.propertyId },
    );
  }
  if (kind === "task") {
    const previous = editing?.kind === "task" ? editing.item : null;
    const nextTask: TaskItem = { ...previous,assetId:String(payload.assetId||""),
      repeat:String(payload.repeat || ""), notes:String(payload.notes || "").trim(), unit:String(payload.unit || "").trim(),
      anchorDay: previous && previous.dueDate===payload.dueDate && previous.repeat===payload.repeat ? previous.anchorDay : undefined,
      id: previous?.id || uid("tk"), title: String(payload.title), type: payload.type as TaskItem["type"], propertyId: String(payload.propertyId || ""), dueDate: String(payload.dueDate), status: previous?.status || "pending", priority: payload.priority as TaskItem["priority"] };
    return withActivity(
      { ...current, tasks: previous ? current.tasks.map((task) => task.id === previous.id ? nextTask : task) : [...current.tasks, nextTask] },
      { title: previous ? "Task updated" : "Task added", detail: `${nextTask.title} - ${propertyName(current, nextTask.propertyId)}`, outcome: nextTask.status === "done" ? "Marked complete" : `Visible in tasks until ${nextTask.dueDate}`, tone: nextTask.status === "done" ? "success" : nextTask.priority === "high" ? "urgent" : "warning", tab: "tasks", propertyId: nextTask.propertyId || undefined },
    );
  }
  const previous = editing?.kind === "document" ? editing.item : null;
  const nextDoc = {
    assetId:String(payload.assetId||""),repairId:String(payload.repairId||""),notes:String(payload.notes||""),
    unit:String(payload.unit||""),amount:String(payload.amount||""),expiry:String(payload.expiry||""),
    id: uploadedDocPatch.id || previous?.id || uid("d"),
    name: String(payload.name),
    type: payload.type as DocItem["type"],
    propertyId: String(payload.propertyId),
    tenantName: String(payload.tenantName || ""),
    date: String(payload.date),
    size: String(uploadedDocPatch.size || payload.size || previous?.size || "0 KB"),
    fileName: uploadedDocPatch.fileName || previous?.fileName,
    filePath: uploadedDocPatch.filePath || previous?.filePath,
    mimeType: uploadedDocPatch.mimeType || previous?.mimeType,
    uploadedAt: uploadedDocPatch.uploadedAt || previous?.uploadedAt,
  };
  return withActivity(
    { ...current, docs: previous ? current.docs.map((doc) => doc.id === previous.id ? nextDoc : doc) : [...current.docs, nextDoc] },
    { title: previous ? "Document updated" : "Document uploaded", detail: `${nextDoc.name} - ${propertyName(current, nextDoc.propertyId)}`, outcome: nextDoc.filePath ? "File is attached and ready to open" : "Document record is saved without an attached file", tone: nextDoc.filePath ? "success" : "neutral", tab: "documents", propertyId: nextDoc.propertyId },
  );
}
