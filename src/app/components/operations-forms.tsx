import {useHarbor} from "./harbor";
import React, {useState} from "react";
import {calendarKey} from "../calendar.mjs";
import {decisions, intervals, nextOccurrence, templates} from "../schedules.mjs";
import {money,propertyName,daysUntil} from "../utils";
import type {AppData,TaskItem,Tenant,LeaseEntry} from "../types";
import {Button,PageHeader,AddButton,SearchAndFilterBar,EmptyState} from "./home-harbor-ui";
import {Users} from "lucide-react";

const input="mt-1 min-h-12 w-full min-w-0 rounded-xl border border-border bg-card px-3 py-2 text-base";
const label="block text-sm font-semibold";

export function TaskOptions({task,template}:{task?:TaskItem;template?:number}) {
  const suggestion=template===undefined?undefined:templates[template];
  const [selected,select]=useState(template===undefined?"":String(template));
  const [repeat,setRepeat]=useState(task?.repeat || suggestion?.[2] || "");
  const [name,setName]=useState(task?.title || suggestion?.[0] || "");
  const [type,setType]=useState(task?.type || suggestion?.[1] || "reminder");
  return <>
    {!task && <label className={label}>Maintenance templates
      <select className={input} value={selected} onChange={e=>{
        const id=e.target.value;
        select(id);
        const [title,category,interval]=templates[Number(id)] || [];
        setName(id?title:"");setType(id?category as TaskItem["type"]:"reminder");setRepeat(id?interval:"");
      }}>
        <option value="">Custom task</option>
        {templates.map(([title],i)=><option key={title} value={i}>{title}</option>)}
      </select>
      <span className="block pt-1 text-xs font-normal text-muted-foreground">Editable suggestions only. No visit is booked.</span>
    </label>}
    <label className={label}>Task<input name="title" required pattern=".*\S.*" value={name} onChange={e=>setName(e.target.value)} className={input}/></label>
    <label className={label}>Unit (optional)<input name="unit" defaultValue={task?.unit} className={input}/></label>
    <fieldset className="hh-options"><legend>Category</legend>
      {["maintenance","inspection","lease","financial","reminder"].map(t=><label key={t}>
        <input type="radio" name="type" value={t} checked={type===t} onChange={()=>setType(t as TaskItem["type"])}/>{t[0].toUpperCase()+t.slice(1)}
      </label>)}
    </fieldset>
    <details className="hh-group space-y-3 px-3 pb-2" open={!!repeat||!!task}><summary>More options</summary>
    <label className={label}>Priority<select className={input} name="priority" defaultValue={task?.priority || "medium"}>
      <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
    </select></label>
    <label className={label}>Repeat<select className={input} name="repeat" value={repeat} onChange={e=>setRepeat(e.target.value)}>
      <option value="">Once</option>{Object.entries(intervals).map(([id,text])=><option key={id} value={id}>{text}</option>)}
    </select></label>
    <label className={label}>Notes<textarea name="notes" defaultValue={task?.notes} className={input}/></label></details>
  </>;
}

export function CompletionForm({task,save}:{task:TaskItem;save:(date:string,basis:string,note:string)=>void}) {
  const [date,setDate]=useState(calendarKey());
  const [basis,setBasis]=useState<string>(task.basis || "completion");
  const [note,setNote]=useState("");
  let next,error;
  const [saveError,setSaveError]=useState("");
  try { next=nextOccurrence(task,date,basis); } catch(e){error=(e as Error).message}
  return <form className="space-y-4" onSubmit={e=>{e.preventDefault();if(next) {try{save(date,basis,note)}catch(e){setSaveError((e as Error).message)}}}}>
    <h2 className="text-xl font-semibold">Complete task</h2>
    <p>{task.title} · Due {task.dueDate}</p>
    <label className={label}>Completion date<input className={input} type="date" value={date} onChange={e=>setDate(e.target.value)} required max={calendarKey()}/></label>
    <fieldset className="hh-choice"><legend>Next occurrence</legend>
      {["completion","schedule"].map(value=><label key={value} className="flex min-h-12 items-center gap-3">
        <input type="radio" name="basis" checked={basis===value} onChange={()=>setBasis(value)}/>
        {value==="completion"?"From completion date":"From original schedule"}
      </label>)}
    </fieldset>
    {next && <p role="status" className="rounded-xl bg-secondary p-4 text-secondary-foreground">Next due {next.dueDate}{next.skipped>0 && " · "+next.skipped+" missed intervals skipped"}</p>}
    {(error || saveError) && <p role="alert">{error || saveError}</p>}
    <label className={label}>Completion notes<textarea className={input} value={note} onChange={e=>setNote(e.target.value)}/></label>
    <Button className="w-full" type="submit" disabled={!next}>Save completion</Button>
  </form>;
}

export function RenewalForm({tenant,save}:{tenant:Tenant;save:(entry:LeaseEntry)=>void}) {
  const last=tenant.history?.at(-1);
  const draft=last && !last.apply ? last : undefined;
  const [choice,setChoice]=useState(draft?.choice || decisions[0]);
  const [error,setError]=useState("");
  const [id]=useState(()=>crypto.randomUUID());
  const renewal=choice==="Renewal agreed";
  return <form className="space-y-4" onChange={()=>setError("")} onSubmit={event=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const read=(key:string)=>String(form.get(key)||"");
    try {save({id,choice,apply:form.has("apply"),start:read("start"),end:read("end"),rent:read("rent"),note:read("note").trim()})}
    catch(e){setError((e as Error).message)}
  }}>
    <h2 className="text-xl font-semibold">Renewal decision</h2>
    <p>{tenant.name} · {tenant.unit} · {tenant.leaseEnd || "No end date"}</p>
    <fieldset className="hh-choice"><legend>Decision status</legend>
      {decisions.map(d=><label key={d}><input type="radio" name="decision" checked={choice===d} onChange={()=>setChoice(d)}/>{d}</label>)}
    </fieldset>
    {(renewal || choice==="Month-to-month") && <div key={choice} className="space-y-3">
      <label className={label}>Effective date<input name="start" className={input} type="date" defaultValue={draft?.start}/></label>
      {renewal && <label className={label}>New lease end<input name="end" className={input} type="date" defaultValue={draft?.end}/></label>}
      <label className={label}>Monthly contractual rent<input className={input} name="rent" min="0" type="number" step="0.01" defaultValue={draft?.rent || tenant.rent}/></label>
      <label className="flex min-h-12 items-center gap-3"><input type="checkbox" name="apply"/>Apply these terms now and mark the tenancy active</label>
    </div>}
    <label className={label}>Note<textarea name="note" className={input}/></label>
    <p className="hh-note">For your records only. Future terms stay in history until you apply them. No notice or agreement is sent.</p>
    {error && <p role="alert" className="text-[var(--hh-urgent)]">{error}</p>}
    <Button type="submit" className="w-full">Save decision</Button>
  </form>;
}

export function Directory({data,back,add,edit,renew,passport,leave}:{leave:(tenant:Tenant)=>void;data:AppData;back:()=>void;add:()=>void;edit:(t:Tenant)=>void;renew:(t:Tenant)=>void;passport:(id:string)=>void}){
  const h=useHarbor();
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("All");
  const [property,setProperty]=useState("");
  const former=filter==="Former";
  const residents: (Tenant & {movedOutOn?:string})[]=former ? data.formerTenants || [] : data.tenants;
  const tenants=residents.filter(t=>{
    const days=daysUntil(t.leaseEnd);
    return (!property || property===t.propertyId) &&
      [t.name,t.unit,propertyName(data,t.propertyId)].join(" ").toLowerCase().includes(query.trim().toLowerCase()) &&
      (former || filter==="All" || (filter==="Active" && t.status==="active") ||
       (filter==="Expiring soon" && days!==null && days>=0 && days<=60) ||
       (filter==="Past end date" && days!==null && days<0));
  });
  return <div className="mx-auto max-w-2xl pb-28">
    <PageHeader title="Tenants & leases" subtitle={tenants.length+" listed · "+tenants.filter(t=>(daysUntil(t.leaseEnd)??Infinity)<=60).length+" to review"} onBack={back} action={<AddButton label="Tenant" onClick={add}/>}/>
    <SearchAndFilterBar query={query} onQueryChange={setQuery} placeholder="Search tenants, properties or units" filters={["All","Active","Expiring soon","Past end date","Former"]} activeFilter={filter} onFilterChange={setFilter}/>
    <div className="space-y-4 px-4">
      <select className={input} aria-label="Filter tenants by property" value={property} onChange={e=>setProperty(e.target.value)}>
        <option value="">All properties</option>{data.properties.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}
      </select>
      {!tenants.length && <EmptyState icon={Users} title="No matching tenants" subtitle="Adjust the filters or add a tenant."/>}
      {[true,false].map(attention=>{
        const group=tenants.filter(t=>(!former&&(daysUntil(t.leaseEnd)??Infinity)<=60)===attention);
        return group.length?<div key={String(attention)} className="space-y-2"><h2 className="hh-heading">{former?"Former tenants":attention?"Needs attention":"Tenants"} ({group.length})</h2>
        {group.map(t=><section key={t.id} className="space-y-2 rounded-xl border border-border bg-card p-4">
        <h2 className="font-semibold">{former?t.name:<button className="min-h-11 text-primary" onClick={()=>h.push("tenant",t.id)}>{t.name}</button>} · {t.unit}</h2>
        <p className="text-sm">{propertyName(data,t.propertyId)} · {former ? "Moved out "+t.movedOutOn : t.status}</p>
        <p className="text-sm">{t.leaseStart || "Start unknown"} – {t.leaseEnd || "No end date"} · {money(t.rent)}/mo</p>
        {t.history?.length ? <details>
          <summary className="cursor-pointer py-3 text-sm font-semibold text-primary">{t.history.at(-1)?.choice} · History ({t.history.length})</summary>
          {t.history.slice().reverse().map(h=><div key={h.id} className="space-y-1 border-t border-border py-3 text-sm">
            <p>{h.recordedOn} · {h.choice} · {h.apply?"Applied":"Recorded"}</p>
            <p>Prior term · {propertyName(data,h.previous.propertyId)} · {h.previous.unit} · {h.previous.leaseStart || "Unknown"} – {h.previous.leaseEnd || "Open"} · {money(h.previous.rent)}/mo</p>
            {h.start && <p>New term · {h.start} – {h.end || "Open"} · {h.rent ? money(Number(h.rent))+"/mo":"Rent unspecified"}</p>}
            {h.note && <p>{h.note}</p>}
          </div>)}
        </details>:null}
        {!former&&attention&&<Button onClick={()=>h.push("lease",t.id)}>Review lease</Button>}
        <details><summary className="min-h-11 cursor-pointer py-3 text-sm text-primary">Tenant actions</summary><div className="flex flex-wrap gap-2">
          {!former && <>
          <Button onClick={()=>renew(t)}>Record decision</Button>
          {!attention&&<Button variant="secondary" onClick={()=>h.push("lease",t.id)}>Review lease</Button>}
          <Button variant="ghost" onClick={()=>leave(t)}>Record move-out</Button>
          </>}
          <Button variant="ghost" onClick={()=>passport(t.propertyId)}>Open Passport</Button>
        </div></details>
      </section>)}</div>:null})}
      <p className="hh-caption text-center">Contractual rent is for records only. Payments are not tracked.</p>
    </div>
  </div>;
}
