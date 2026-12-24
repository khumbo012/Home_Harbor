import React, { useState } from "react";
import { ChevronRight, Wrench } from "lucide-react";
import type { AppData, MaintenanceItem, TenantRequest } from "../types";
import { AddButton, Button, EmptyState, PageHeader, SearchAndFilterBar } from "../components/home-harbor-ui";
import { statusLabels } from "./api";
import { narrowRepairs, repairRows } from "./inbox.mjs";

const groups = [["decision","Needs attention"],["handled","Active repairs"],["finished","Resolved"]] as const;

export function RepairInbox({data, requests, onAdd, onReview, onEdit, onProperties, ready}: {
  data:AppData; requests:TenantRequest[]; ready:boolean; onAdd:()=>void;
  onReview:(r:TenantRequest)=>void; onEdit:(m:MaintenanceItem)=>void; onProperties:()=>void;
}) {
  const [query,setQuery] = useState("");
  const [property,setProperty] = useState("");
  const [urgent,setUrgent] = useState(false);
  const [filter,setFilter] = useState(0);
  const rows = repairRows(data,requests);
  const results = narrowRepairs(rows,query,property,urgent);
  const lists = groups.map(([group]) => results.filter(row => row.group === group));
  const filters = ["All","Needs me","Active","Resolved"].map((label,i) =>
    label + " (" + (i ? lists[i-1].length : results.length) + ")");
  return <div className="mx-auto max-w-3xl pb-28">
    <PageHeader title="Repairs" subtitle={ready ? rows.filter(r=>r.group==="decision").length+" need attention" : "Tenant requests pending refresh"}
      action={<AddButton label="Repair" onClick={data.properties.length ? onAdd : onProperties}/>}/>
    {(!ready||rows.length>0)&&<SearchAndFilterBar query={query} onQueryChange={setQuery} placeholder="Search repairs, properties or vendors"
      filters={filters} activeFilter={filters[filter]} onFilterChange={label=>setFilter(filters.indexOf(label))}/>}
    <div className="space-y-5 px-4">
      {(!ready||rows.length>0)&&<>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Filter repairs by property" className="min-h-12 min-w-0 flex-1 rounded-xl border border-border bg-card px-3 text-base" value={property} onChange={e=>setProperty(e.target.value)}>
          <option value="">All properties</option>
          {data.properties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={urgent} onChange={e=>setUrgent(e.target.checked)}/>High priority</label>
      </div>
      {(filter || query || property || urgent) ? <Button variant="ghost" onClick={()=>{setFilter(0);setQuery("");setProperty("");setUrgent(false)}}>Clear filters</Button> : null}
      </>}
      {groups.map(([id,title],i) => (!filter || filter === i+1) && lists[i].length>0 &&
        <section key={id}>
          <h2 className="mb-2 font-semibold">{title} ({lists[i].length})</h2>
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {lists[i].map(({key,item,source,property,priority})=>
              <button key={key} onClick={()=>source==="Tenant"?onReview(item):onEdit(item)} className="flex w-full items-center gap-3 p-4 text-left">
                <Wrench size={18} className="shrink-0 text-primary"/>
                <span className="min-w-0 flex-1">
                  <strong className="block text-sm">{item.title}</strong>
                  <span className="block text-xs text-muted-foreground">{[property,item.unit,item.vendor].filter(Boolean).join(" · ")}</span>
                  <span className="mt-1 block text-xs">{source} · {statusLabels[item.repairStatus] || item.status.replace("-", " ")}
                    {priority==="high" && <strong className="text-[var(--hh-urgent)]"> · High priority</strong>}</span>
                </span>
                {i===0 ? <span className="rounded-lg bg-primary px-2 py-2 text-xs font-semibold text-primary-foreground">{source==="Tenant"?"Review request":"Review repair"} →</span>:<ChevronRight size={16} className="shrink-0 text-primary"/>}
              </button>)}
          </div>
        </section>)}
      {ready && !!rows.length && !(filter ? lists[filter-1] : results).length && <EmptyState icon={Wrench} title={rows.length?"No matching repairs":"No repairs recorded yet"} subtitle={rows.length?"Try clearing filters.":"Record a repair or open a property to manage its maintenance link."}/>}
      {ready && !rows.length && <section className="space-y-3 rounded-xl border border-border bg-card p-4"><EmptyState icon={Wrench} title="No repairs recorded yet" subtitle="Record a repair or share a maintenance link with your tenant."/><Button className="w-full" onClick={data.properties.length?onAdd:onProperties}>{data.properties.length?"Record a repair":"Add a property"}</Button>{!!data.properties.length && <Button variant="secondary" className="w-full" onClick={onProperties}>Share maintenance link</Button>}<p className="hh-caption text-center">No recorded repairs does not mean the property has been inspected.</p></section>}
    </div>
  </div>
}
