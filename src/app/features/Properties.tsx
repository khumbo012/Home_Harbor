import { Building2, Calendar, ChevronRight, Clock, Download, FileText, Mail, Pencil, Phone, Plus, Trash2, Upload, Wrench } from "lucide-react";
import { useState } from "react";
import { useHarbor } from "../components/harbor";
import { AddButton, Button, Chip, EmptyState, IconAction, PageHeader, PropertyCard, SearchAndFilterBar, StatusBadge } from "../components/home-harbor-ui";
import { RepairSettings } from "../repairs/RepairOwnerPanel";
import { statusLabels } from "../repairs/api";
import { repairGroup } from "../repairs/repairPresentation.mjs";
import type { AppData, DocItem, MaintenanceItem, Property, TaskItem, Tenant, TenantRequest } from "../types";
import { docColor, money, priorityStyle, propertyStats } from "../utils";

import { activityTime } from "../domain/activity";
import { buildDashboardActions, needsDecision } from "../domain/attention";

export function PropertiesList({ requests, data, onSelect, onAdd, onEdit, onDelete, onCopyRequestLink }: { requests: TenantRequest[]; data: AppData; onSelect: (id: string) => void; onAdd: () => void; onEdit: (property: Property) => void; onDelete: (id: string) => void; onCopyRequestLink: (property: Property, revoke?: boolean) => void }) {
  const [query, setQuery] = useState("");
  const [filter,setFilter] = useState("All");
  const [compact,setCompact] = useState(false);
  const actions = buildDashboardActions(data,requests);
  const rows = data.properties.map(property=>{
    const stats = propertyStats(data,property.id);
    const work = actions.filter(a=>a.propertyId===property.id);
    const attention = work.filter(needsDecision);
    const upcoming = work.filter(a=>!needsDecision(a) && a.kind!=="maintenance");
    const matches = [property.name,property.address,property.city,...stats.tenants.flatMap(t=>[t.name,t.unit])]
      .join(" ").toLowerCase().includes(query.trim().toLowerCase());
    return {property,stats,attention,upcoming,matches};
  });
  const filtered = rows.filter(({matches,attention,upcoming,property,stats})=>matches &&
    (filter==="All" || (filter==="Needs attention" && attention.length) ||
     (filter==="Upcoming" && upcoming.length) || (filter==="Vacancies" && stats.occupiedUnits<property.units)));
  return <div className="mx-auto max-w-5xl pb-28">
    <PageHeader title="Properties" subtitle={rows.length+(rows.length===1?" property":" properties")+" · "+data.properties.reduce((n,p)=>n+p.units,0)+" units · "+rows.filter(r=>r.attention.length).length+" need attention"}
      action={<AddButton label="Property" onClick={onAdd}/>}/>
    <SearchAndFilterBar query={query} onQueryChange={setQuery} placeholder="Search properties, tenants or units"
      filters={["All","Needs attention","Upcoming","Vacancies"]} activeFilter={filter} onFilterChange={setFilter}/>
    <div className="flex items-center justify-between px-4 text-sm">
      <span>{filtered.length} shown</span><button className="min-h-11 font-semibold text-primary" aria-pressed={compact} onClick={()=>setCompact(!compact)}>{compact?"Show photos":"Compact list"}</button>
    </div>
    <div className={"grid items-start gap-4 px-4 "+(compact?"":"md:grid-cols-2")}>
      {filtered.map(({property,attention,upcoming})=><div key={property.id}>
        <PropertyCard property={property} data={data} compact={compact} summary={attention[0]?.title || upcoming[0]?.title} attention={attention.length} onSelect={onSelect} onEdit={onEdit} onDelete={onDelete}/>
        <details className="text-sm">
          <summary className="cursor-pointer py-3 font-semibold text-primary">Property-wide maintenance link</summary>
          <p className="text-muted-foreground">Anyone with this link can submit a request for this property. It covers all units.</p>
          <div className="flex gap-2 py-2">
            <Button variant="secondary" onClick={()=>onCopyRequestLink(property)}>Copy link</Button>
            <Button variant="ghost" onClick={()=>onCopyRequestLink(property,true)}>Revoke link</Button>
          </div>
        </details>
      </div>)}
      {!filtered.length && <EmptyState icon={Building2} title="No properties found" subtitle="Try another filter or add a property."/>}
    </div>
  </div>;
}

export function PropertyDetail({ onRenew, onLink, onTask, requests, onReview, onAddTask, data, propertyId, onBack, onAddTenant, onAddMaintenance, onAddDocument, onEditProperty, onDeleteProperty, onEditTenant, onDeleteTenant, onEditMaintenance, onDeleteMaintenance, onOpenDocument, onEditDocument, onDeleteDocument, updateMaintenance }: {
  onRenew: (tenant:Tenant)=>void;
  onLink: (property:Property, tenant:Tenant, action:"unit-copy"|"unit-replace"|"unit-revoke")=>void;
  onTask: (task:TaskItem)=>void;
  requests: TenantRequest[];
  onReview: (request: TenantRequest)=>void;
  onAddTask: ()=>void;
  data: AppData;
  propertyId: string;
  onBack: () => void;
  onAddTenant: () => void;
  onAddMaintenance: () => void;
  onAddDocument: () => void;
  onEditProperty: (property: Property) => void;
  onDeleteProperty: (id: string) => void;
  onEditTenant: (tenant: Tenant) => void;
  onDeleteTenant: (id: string) => void;
  onEditMaintenance: (item: MaintenanceItem) => void;
  onDeleteMaintenance: (id: string) => void;
  onOpenDocument: (filePath: string) => void;
  onEditDocument: (doc: DocItem) => void;
  onDeleteDocument: (id: string) => void;
  updateMaintenance: (id: string, status: MaintenanceItem["status"]) => void;
}) {
  const h=useHarbor();
  const [activeTab, setActiveTab] = useState<"overview" | "tenants" | "maintenance" | "documents">("overview");
  const property = data.properties.find((p) => p.id === propertyId);
  if (!property) return <PageHeader title="Property not found" onBack={onBack} />;

  const stats = propertyStats(data, propertyId);
  const maintenance = data.maintenance.filter((m) => m.propertyId === propertyId);
  const docs = data.docs.filter((d) => d.propertyId === propertyId);
  const reports = requests.filter(r=>r.propertyId===propertyId);
  const work = buildDashboardActions(data,reports).filter(a=>a.propertyId===propertyId);
  const decisions = work.filter(needsDecision);
  const openIssues = reports.filter(r=>repairGroup(r)!=="finished").length + maintenance.filter(m=>m.status!=="resolved").length;
  const vacant = Math.max(property.units - stats.occupiedUnits, 0);

  return (
    <div className="pb-24 lg:pb-10">
      <PageHeader
        title="Property Passport" onBack={onBack}
        action={<div className="flex"><IconAction label="Edit property" icon={Pencil} onClick={()=>onEditProperty(property)}/>
          <IconAction label="Delete property" icon={Trash2} tone="danger" onClick={()=>onDeleteProperty(property.id)}/></div>}/>
      <div className="space-y-3 px-4 pt-4">
        {property.imageUrl && <img src={property.imageUrl} referrerPolicy="no-referrer" alt="" className="aspect-[3.2] w-full rounded-lg object-cover"/>}
        <div><h2 className="text-xl font-semibold">{property.name}</h2>
          <p className="text-sm text-muted-foreground">{[property.address,property.city,property.propertyType].filter(Boolean).join(" · ")}</p></div>
        <div className="hh-brief">
          <p className="text-xs">Property brief</p>
          <p className="mt-1 text-lg font-semibold">{decisions.length ? decisions.length+" to review" : "Property overview"}</p>
          <dl className="mt-4 grid grid-cols-3 gap-2">
            {[[stats.occupiedUnits+"/"+property.units,"Occupied"],[money(stats.revenue),"Contractual / mo"],[openIssues,"Open repairs"]].map(([value,label])=>
              <div key={label} className="flex flex-col-reverse"><dt className="text-xs">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
          </dl>
        </div>
      </div>
      <div className="px-4 pb-1 pt-4">
        <div className="flex gap-1 rounded-xl bg-muted/50 p-1">
          {(["overview","tenants","maintenance","documents"] as const).map((tab) => (
            <button key={tab} aria-pressed={activeTab===tab} onClick={()=>setActiveTab(tab)}
              className={"min-h-11 min-w-0 flex-1 rounded-lg text-xs font-semibold capitalize "+(activeTab===tab?"bg-card text-primary shadow-sm":"text-muted-foreground")}>
              {tab==="maintenance"?"Repairs":tab==="documents"?"Docs":tab}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 px-4 pt-4">
        {activeTab === "overview" && (
          <>
            <div className="hh-actions">
              <Button variant="secondary" onClick={onAddMaintenance}>Record repair</Button>
              <Button variant="secondary" onClick={onAddTask}>Create task</Button>
              <Button variant="secondary" onClick={onAddDocument}>Upload file</Button>
            </div>
            {[true,false].map(decision=>{
              const group=work.filter(a=>needsDecision(a)===decision);
              return group.length?<section key={String(decision)}><h2 className="hh-heading">{decision?"Needs your attention":"Upcoming schedule"} ({group.length})</h2>
              {group.map(a=><button key={a.id} className="block min-h-12 w-full border-b border-border py-2 text-left text-sm" onClick={()=>{
              const request=reports.find(r=>r.id===a.requestId);
              if(request) onReview(request);
              else if(a.record?.kind==="tenant") onEditTenant(a.record.item);
              else if(a.record?.kind==="maintenance") onEditMaintenance(a.record.item);
              else if(a.record?.kind==="task") onTask(a.record.item);
            }}><strong>{a.title}</strong><span className="block text-xs text-muted-foreground">{a.reason}</span></button>)}</section>:null})}
            <div className="hh-group">
              <button className="hh-line" onClick={()=>h.push("equipment",property.id)}><Wrench size={18}/>Equipment & systems<ChevronRight size={16} className="ml-auto"/></button>
              <button className="hh-line" onClick={()=>h.push("history",property.id)}><Clock size={18}/>Property history<ChevronRight size={16} className="ml-auto"/></button>
            </div>
            <details><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Repair coordination settings</summary><RepairSettings propertyId={property.id}/></details>
          </>)}
        {(activeTab==="overview" || activeTab==="tenants") && (<>

            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Units & Tenants</p>
              <button onClick={onAddTenant} className="flex items-center gap-1 text-xs font-semibold text-[var(--hh-primary)]"><Plus className="h-3.5 w-3.5" />Add tenant</button>
            </div>
            {stats.tenants.map((tenant) => (
              <div key={tenant.id} className="rounded-[1.35rem] border border-border bg-card/90 p-4">
                <div className="mb-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="text-sm font-semibold leading-tight text-foreground">{tenant.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{tenant.unit} - {money(tenant.rent)}/mo</p></div>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    <StatusBadge status={tenant.status} />
                    <IconAction label="Edit tenant" icon={Pencil} onClick={() => onEditTenant(tenant)} />
                    <IconAction label="Delete tenant" icon={Trash2} tone="danger" onClick={() => onDeleteTenant(tenant.id)} />
                  </div>
                </div>
                <div className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground"><Calendar className="h-3.5 w-3.5" /><span>{tenant.leaseStart} - {tenant.leaseEnd}</span></div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={()=>h.push("tenant",tenant.id)}>Tenant profile</Button>
                  <Button variant="secondary" onClick={()=>h.push("link",tenant.id)}>Manage link</Button>
                </div>
                <button className="min-h-11 text-sm font-semibold text-primary" onClick={()=>onRenew(tenant)}>Record renewal decision</button>
                <details className="my-2 text-sm">
                  <summary className="min-h-11 cursor-pointer py-3 font-semibold text-primary">Private maintenance link · {tenant.unit}</summary>
                  <p className="text-xs text-muted-foreground">For this tenant’s unit only. Replacing or revoking disables previous copies. Other property-wide links remain separate.</p>
                  <div className="flex flex-wrap gap-2 py-2">
                    <Button onClick={()=>onLink(property,tenant,"unit-copy")}>Copy link</Button>
                    <Button variant="secondary" onClick={()=>onLink(property,tenant,"unit-replace")}>Replace</Button>
                    <Button variant="ghost" onClick={()=>onLink(property,tenant,"unit-revoke")}>Revoke</Button>
                  </div>
                </details>
                {tenant.notes && <p className="mb-3 rounded-xl bg-muted/40 px-3 py-2 text-xs italic leading-relaxed text-muted-foreground">"{tenant.notes}"</p>}
                <div className="flex items-center gap-3 border-t border-border pt-3">
                  <a href={`tel:${tenant.phone}`} className="flex items-center gap-1.5 text-xs font-semibold text-[var(--hh-primary)] hover:opacity-60"><Phone className="h-3.5 w-3.5" />{tenant.phone}</a>
                  <span className="h-3 w-px bg-border" />
                  <a href={`mailto:${tenant.email}`} className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-semibold text-[var(--hh-primary)] hover:opacity-60"><Mail className="h-3.5 w-3.5 flex-shrink-0" /><span className="truncate">{tenant.email}</span></a>
                </div>
              </div>
            ))}
            {vacant > 0 && (
              <button onClick={onAddTenant} className="flex w-full items-center gap-3 rounded-[1.35rem] border-2 border-dashed border-border p-4 text-left transition-colors hover:border-[var(--hh-primary)]/30">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted"><Plus className="h-4 w-4 text-muted-foreground" /></div>
                <div><p className="text-sm font-bold text-foreground">{vacant} vacant {vacant === 1 ? "unit" : "units"}</p><p className="text-xs text-muted-foreground">Add tenant details and lease dates</p></div>
              </button>
            )}
          </>
        )}

        {activeTab==="overview" && data.activity?.some(event=>event.propertyId===propertyId) && <section>
          <h2 className="mt-5 font-semibold">Recent property activity</h2>
          {data.activity.filter(event=>event.propertyId===propertyId).slice(0,6).map(event=>
            <div key={event.id} className="border-b border-border py-3 text-sm">
              <p>{event.title} · {event.detail}</p>
              <p className="text-xs text-muted-foreground">{activityTime(event.at)}</p>
            </div>)}
        </section>}
        {activeTab === "maintenance" && (
          <>
            <div className="flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Requests</p><button onClick={onAddMaintenance} className="flex items-center gap-1 text-xs font-semibold text-[var(--hh-primary)]"><Plus className="h-3.5 w-3.5" />Add</button></div>
            {reports.map(r=><button key={r.id} onClick={()=>onReview(r)} className="min-h-14 w-full rounded-xl border border-border bg-card p-4 text-left text-sm"><strong>{r.title}</strong><span className="block text-xs text-muted-foreground">{r.tenantName} · {statusLabels[r.repairStatus || ""] || r.status}</span></button>)}
            {maintenance.length === 0 && !reports.length ? <EmptyState icon={Wrench} title="No maintenance requests" /> : maintenance.map((item) => (
              <div key={item.id} className="rounded-[1.35rem] border border-border bg-card/90 p-4">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="flex-1 text-sm font-semibold leading-tight text-foreground">{item.title}</p>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    <StatusBadge status={item.status} />
                    <IconAction label="Edit maintenance" icon={Pencil} onClick={() => onEditMaintenance(item)} />
                    <IconAction label="Delete maintenance" icon={Trash2} tone="danger" onClick={() => onDeleteMaintenance(item.id)} />
                  </div>
                </div>
                <p className="mb-3 text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"><span>{item.unit} - {item.tenantName}</span><span>{item.date}</span>{item.vendor && <span className="font-bold text-[var(--hh-primary)]">{item.vendor}</span>}</div>
                <div className="flex items-center justify-between gap-2">
                  <Chip className={priorityStyle(item.priority)}>{item.priority}</Chip>
                  {item.status !== "resolved" ? <button onClick={() => updateMaintenance(item.id, "resolved")} className="text-xs font-semibold text-[var(--hh-success)]">Mark resolved</button> : <button onClick={() => updateMaintenance(item.id, "open")} className="text-xs font-semibold text-[var(--hh-primary)]">Reopen</button>}
                </div>
              </div>
            ))}
          </>
        )}

        {activeTab === "documents" && (
          <>
            <div className="flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Files</p><button onClick={onAddDocument} className="flex items-center gap-1 text-xs font-semibold text-[var(--hh-primary)]"><Upload className="h-3.5 w-3.5" />Upload</button></div>
            {docs.length === 0 ? <EmptyState icon={FileText} title="No documents yet" /> : docs.map((doc) => (
              <div key={doc.id} className="flex items-center gap-3 rounded-xl border border-border bg-card/90 p-4">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${docColor(doc.type)}`}><FileText className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-foreground">{doc.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{doc.date} - {doc.size}{doc.fileName ? ` - ${doc.fileName}` : ""}</p></div>
                <div className="flex flex-shrink-0 gap-2">
                  {doc.filePath && <IconAction label="Open file" icon={Download} onClick={() => onOpenDocument(doc.filePath!)} />}
                  <IconAction label="Edit document" icon={Pencil} onClick={() => onEditDocument(doc)} />
                  <IconAction label="Delete document" icon={Trash2} tone="danger" onClick={() => onDeleteDocument(doc.id)} />
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
