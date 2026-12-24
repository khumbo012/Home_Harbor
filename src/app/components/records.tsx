import React,{useState} from "react";
import {Droplets,Zap,House,Building2,WashingMachine,Fan,FileText,Wrench,History,Calendar,Plus,Phone,Mail,BookOpen,CheckCircle2} from "lucide-react";
import {useHarbor,Row,Group,Page,SelectProperty,FileList} from "./harbor";
import {Button,AddButton,EmptyState,SearchInput,SearchAndFilterBar} from "./home-harbor-ui";
import {calendarKey} from "../calendar.mjs";
import {propertyName,uid,money} from "../utils";
import {saveEquipment, recordService} from "../domain/equipment.mjs";
import type {Asset,ServiceRecord,Contractor} from "../types";
import {supabase} from "../services";

const equipmentIcon=(category:string)=>({
  HVAC:Fan, Plumbing:Droplets, Electrical:Zap, Appliances:WashingMachine, Roofing:House, Structural:Building2
} as Record<string,typeof Fan>)[category]||Wrench;
const categories=["HVAC","Plumbing","Electrical","Appliances","Roofing","Structural","Other"];
const read=(f:FormData,name:string)=>String(f.get(name)||"").trim();
const words=(query:string,...values:unknown[])=>values.join(" ").toLowerCase().includes(query.toLowerCase().trim());
const optional=(v?:string)=>v||"Not recorded";

function PropertyFilter({id,select}:{id:string;select:(value:string)=>void}){
  const property=useHarbor().data.properties.find(p=>p.id===id);
  return <div className="hh-group"><div className="hh-line">
    {property?.imageUrl&&<img src={property.imageUrl} alt="" referrerPolicy="no-referrer" className="size-12 rounded-lg object-cover"/>}
    <div className="min-w-0 flex-1"><SelectProperty value={id} change={select}/>
      {property&&<span className="hh-caption">{property.address} · {property.units} {property.units===1?"unit":"units"}</span>}
    </div>
  </div></div>
}
export function Equipment(){
  const h=useHarbor(), {data,route}=h;
  const [property,select]=useState(route?.id||"");
  const [query,search]=useState("");
  const [filter,set]=useState("All");
  const list=(data.assets||[]).filter(a=>(!property||a.propertyId===property) && words(query,a.name,a.units,a.location,a.model,a.manufacturer) &&
    (filter==="All" || (filter==="Archived"?["Replaced","Archived"].includes(a.status):a.category===filter)));
  return <Page title="Equipment & systems" action={<AddButton label="Equipment" onClick={()=>h.sheet("assetForm",property)}/>}>
    <PropertyFilter id={property} select={select}/>
    <SearchInput value={query} onChange={search} placeholder="Search equipment or unit"/>
    <SearchAndFilterBar filters={["All",...categories,"Archived"]} activeFilter={filter} onFilterChange={set}/>
    {list.length?<Group title={list.length+(list.length===1?" item":" items")}>{list.map(a=>{
      const latest=data.services?.filter(r=>r.assetId===a.id).sort((a,b)=>b.date.localeCompare(a.date))[0];
      return <Row key={a.id} icon={equipmentIcon(a.category)} title={[a.name,a.location].filter(Boolean).join(" · ")} detail={<>{a.category} · {propertyName(data,a.propertyId)} · {a.units || "Property"}<br/>{a.status} · Last service {latest?.date||"not recorded"}<br/><span className="text-primary">Warranty {a.warranty?"ends "+a.warranty:"unknown"}</span></>} onClick={()=>h.push("asset",a.id)}/>
    })}</Group>:<EmptyState icon={Fan} title="No equipment found" subtitle="Add a system or change the filters."/>}
    <p className="hh-caption">Unknown service dates and warranties stay blank until recorded.</p>
  </Page>
}

export function AssetForm(){
  const h=useHarbor(),{data,panel}=h;
  const old=data.assets?.find(a=>a.id===panel?.id);
  const replacing=panel?.kind==="replacement";
  const item=replacing?undefined:old;
  const [property,select]=useState(old?.propertyId || data.properties.find(p=>p.id===panel?.id)?.id || data.properties[0]?.id || "");
  const [category,set]=useState(old?.category||"HVAC");
  const [error,fail]=useState("");
  return <form className="hh-form" onSubmit={e=>{
    e.preventDefault();
    const f=new FormData(e.currentTarget), field=(key:string)=>read(f,key);
    const asset:Asset={id:item?.id||uid("asset"),propertyId:property,name:field("name"),category,location:field("location"),units:field("units"),
      manufacturer:field("manufacturer"),model:field("model"),serial:field("serial"),installed:field("installed"),warranty:field("warranty"),notes:field("notes"),
      status:item?.status||"Active",created:item?.created||calendarKey(),predecessor:replacing?old?.id:item?.predecessor};
    try {
      const next=saveEquipment(data,asset,replacing);
      h.update(d=>d===data?next:saveEquipment(d,asset,replacing));
    } catch(err){return fail((err as Error).message)}
    h.close();if(!item)h.push("asset",asset.id);
  }}>
    <h2>{replacing?"Record replacement":item?"Edit equipment":"Add equipment"}</h2>
    <label>Equipment name<input name="name" required defaultValue={item?.name} placeholder="e.g. Main gas furnace"/></label>
    <fieldset><legend className="hh-heading">Category</legend><div className="flex flex-wrap gap-2">{categories.map(c=><button className={"min-h-11 rounded-xl border border-border px-3 text-sm "+(category===c?"bg-primary text-primary-foreground":"bg-card")} key={c} aria-pressed={category===c} type="button" onClick={()=>set(c)}>{c}</button>)}</div></fieldset>
    {old?<p>{propertyName(data,property)}</p>:<label>Property<SelectProperty value={property} change={select} all={false}/></label>}
    <label>Unit or shared units<input name="units" defaultValue={old?.units} placeholder="e.g. Units 1 and 2"/></label>
    <label>Physical location<input name="location" defaultValue={old?.location} placeholder="e.g. Basement"/></label>
    <details open><summary className="min-h-11 cursor-pointer font-semibold">More details · Optional</summary>
      <div className="hh-form">{(["manufacturer","model","serial","installed","warranty"] as const).map((k,i)=>
        <label key={k}>{["Manufacturer","Model number","Serial number","Installation date","Warranty expiration"][i]}<input name={k} type={i>2?"date":"text"} defaultValue={item?.[k]}/></label>)}
      <label>Notes<textarea name="notes" defaultValue={item?.notes}/></label></div>
    </details>
    {error&&<p role="alert">{error}</p>}
    <Button type="submit">{replacing?"Save replacement":"Save equipment"}</Button>
  </form>
}

export function AssetDetail(){
  const h=useHarbor(),{data}=h;
  const a=data.assets?.find(a=>a.id===h.route?.id);
  if(!a)return <Page title="Equipment">Equipment unavailable</Page>;
  const services=(data.services||[]).filter(s=>s.assetId===a.id).sort((a,b)=>b.date.localeCompare(a.date));
  const tasks=data.tasks.filter(t=>t.assetId===a.id && t.status==="pending");
  const repairs=data.maintenance.filter(r=>r.assetId===a.id);
  const docs=data.docs.filter(d=>d.assetId===a.id || services.some(s=>s.documentId===d.id));
  const change=(status:Asset["status"])=>h.update(d=>({...d,assets:d.assets?.map(item=>item.id===a.id?{...item,status}:item)}));
  const live=a.status==="Active"||a.status==="Out of service";
  return <Page title="Equipment detail">
    <div className="flex items-center gap-3"><span className="hh-symbol">{React.createElement(equipmentIcon(a.category))}</span><div><h2 className="font-semibold">{a.name}</h2><p className="hh-caption">{[a.category,a.location,a.status].filter(Boolean).join(" · ")}</p></div></div>
    <p>{propertyName(data,a.propertyId)} · {a.units||"Property"}</p>
    <dl className="hh-even rounded-xl border border-border bg-card p-4">{[["Manufacturer",a.manufacturer],["Model number",a.model],["Serial number",a.serial],["Installation date",a.installed],["Last service",services[0]?.date],["Warranty expires",a.warranty]].map(([k,v])=><div key={k}><dt className="hh-caption">{k}</dt><dd className="text-sm font-semibold">{optional(v)}</dd></div>)}</dl>
    {a.notes&&<p>{a.notes}</p>}
    <Group title="Upcoming maintenance">{tasks.map(t=><Row key={t.id} icon={Calendar} title={t.title} detail={t.dueDate} onClick={()=>h.push("task",t.id)}/>)}{!tasks.length&&<Row title="No upcoming maintenance"/>}</Group>
    <Group title="Related repairs">{repairs.map(r=><Row key={r.id} icon={Wrench} title={r.title} detail={r.status} onClick={()=>h.edit({kind:"maintenance",item:r})}/>)}{live&&<Row icon={Plus} title="Record repair" onClick={()=>h.add("maintenance",a.propertyId,a.id)}/>}</Group>
    <Group title="Supporting documents"><FileList docs={docs}/><Row icon={Plus} title="Upload document" onClick={()=>h.add("document",a.propertyId,a.id)}/></Group>
    <Group title="Service history">{services.map(s=><Row key={s.id} title={s.type+" · "+s.date} detail={[s.work,s.vendor,s.cost && money(Number(s.cost))].filter(Boolean).join(" · ")} onClick={data.docs.some(d=>d.id===s.documentId)?()=>h.push("document",s.documentId):undefined}/>)}{!services.length&&<Row title="No completed service recorded"/>}</Group>
    {data.assets?.filter(other=>other.id===a.predecessor||other.predecessor===a.id).map(other=><Button key={other.id} variant="secondary" onClick={()=>h.push("asset",other.id)}>{other.id===a.predecessor?"Previous":"Replacement"} · {other.name}</Button>)}
    {live&&<><Button onClick={()=>h.sheet("service",a.id)}>Record service</Button>
      <div className="hh-even"><Button variant="secondary" onClick={()=>h.add("task",a.propertyId,a.id)}>Create task</Button>
      <Button variant="secondary" onClick={()=>h.sheet("assetForm",a.id)}>Edit equipment</Button></div></>}
    {live&&<details><summary className="min-h-11 cursor-pointer py-3 text-primary">Manage equipment</summary><Group><Row title={a.status==="Active"?"Mark out of service":"Return to service"} onClick={()=>change(a.status==="Active"?"Out of service":"Active")}/><Row title="Record replacement" onClick={()=>h.sheet("replacement",a.id)}/><Row title="Archive equipment" onClick={()=>{if(confirm("Archive this equipment and keep its history?"))change("Archived")}}/></Group></details>}
  </Page>
}

export function ServiceForm(){
  const h=useHarbor(),{data}=h;
  const active=(data.assets||[]).filter(a=>a.status==="Active"||a.status==="Out of service");
  const [id,select]=useState(h.panel?.id||active[0]?.id||"");
  const [error,fail]=useState("");
  const asset=active.find(a=>a.id===id);
  if(!asset)return <div className="hh-form"><h2>Record service</h2><p>Add equipment before recording service.</p><Button onClick={()=>h.sheet("assetForm")}>Add equipment</Button></div>;
  return <form className="hh-form" onSubmit={e=>{
    e.preventDefault();
    const f=new FormData(e.currentTarget),get=(k:string)=>read(f,k);
    const service:ServiceRecord={id:uid("service"),assetId:id,date:get("date"),type:get("type"),work:get("work"),vendor:get("vendor"),cost:get("cost"),documentId:get("documentId"),taskId:get("taskId"),repairId:get("repairId")};
    try {
      const complete=f.has("complete");
      const next=recordService(data,service,complete);
      h.update(d=>d===data?next:recordService(d,service,complete));
      h.close();
    }catch(err){return fail((err as Error).message)}
  }}>
    <h2>Record service</h2><label>Equipment<select value={id} onChange={e=>select(e.target.value)}>{active.map(a=><option key={a.id} value={a.id}>{a.name} · {propertyName(data,a.propertyId)}</option>)}</select></label>
    <p className="hh-note">Completed work only. Recording a cost does not confirm payment.</p>
    <label>Service date<input type="date" name="date" required max={calendarKey()} defaultValue={calendarKey()}/></label>
    <fieldset className="hh-options"><legend>Service type</legend>{["Routine maintenance","Inspection","Repair","Installation","Other"].map((t,i)=><label key={t}><input type="radio" name="type" value={t} defaultChecked={!i}/>{t}</label>)}</fieldset>
    <label>Completed work<textarea name="work" rows={3} required/></label>
    <div className="hh-even"><label>Vendor<input name="vendor" list="vendors"/></label><datalist id="vendors">{data.contractors?.map(c=><option key={c.id}>{c.name}</option>)}</datalist>
    <label>Recorded cost<input type="number" name="cost" min="0" step="0.01"/></label></div>
    <div className="hh-form" key={id}>
      <label>Invoice or receipt<select name="documentId"><option value="">None</option>{data.docs.filter(d=>d.propertyId===asset.propertyId).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label>Related repair<select name="repairId"><option value="">None</option>{data.maintenance.filter(r=>r.propertyId===asset.propertyId&&(!r.assetId||r.assetId===id)).map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
      <label>Related task<select name="taskId"><option value="">None</option>{data.tasks.filter(t=>t.propertyId===asset.propertyId&&t.status==="pending"&&(!t.assetId||t.assetId===id)).map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
      <label><input type="checkbox" name="complete"/>Mark this task complete when saved</label>
    </div>
    {error&&<p role="alert">{error}</p>}<Button type="submit">Save service record</Button>
  </form>
}

export function HistoryPage(){
  const h=useHarbor(),{data}=h;
  const [property,select]=useState(h.route?.id||"");
  const [query,search]=useState("");
  const [filter,set]=useState("All");
  const [from,date]=useState("");
  const events=[
    ...(data.assets||[]).map(a=>({id:a.id,property:a.propertyId,kind:"Equipment",title:a.name,detail:[a.status,a.units].filter(Boolean).join(" · "),date:a.created,go:()=>h.push("asset",a.id)})),
    ...(data.services||[]).map(s=>{
      const asset=data.assets?.find(a=>a.id===s.assetId);
      return {id:s.id,property:asset?.propertyId,kind:"Service",title:s.work,detail:[asset?.name,s.vendor,s.type].filter(Boolean).join(" · "),date:s.date,go:()=>h.push("asset",s.assetId)};
    }),
    ...data.maintenance.map(m=>({id:m.id,property:m.propertyId,kind:"Repairs",title:m.title,detail:[m.vendor,m.status].filter(Boolean).join(" · "),date:m.date,go:()=>h.edit({kind:"maintenance",item:m})})),
    ...h.requests.map(r=>({id:r.id,property:r.propertyId,kind:"Repairs",title:r.title,detail:r.status,date:r.createdAt,go:()=>h.review(r)})),
    ...data.docs.map(d=>({id:d.id,property:d.propertyId,kind:"Documents",title:d.name,detail:d.type,date:d.uploadedAt||d.date,go:()=>h.push("document",d.id)})),
    ...data.tasks.filter(t=>t.completedOn).map(t=>({id:t.id,property:t.propertyId,kind:"Maintenance",title:t.title,detail:"Completed",date:t.completedOn!,go:()=>h.push("task",t.id)})),
    ...data.activity.map(e=>({id:e.id,property:e.propertyId,kind:"Activity",title:e.title,detail:e.detail,date:e.at,go:()=>h.nav(e.tab)})),
  ].filter(e=>(!property||e.property===property)&&(!from||e.date?.slice(0,10)>=from)&&(filter==="All"||e.kind===filter)&&words(query,e.title,e.detail))
    .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  return <Page title="Property history">
    <PropertyFilter id={property} select={select}/><SearchInput value={query} onChange={search} placeholder="Search activity or equipment"/>
    <label className="hh-caption">From date<input type="date" className="hh-control" value={from} onChange={e=>date(e.target.value)}/></label>
    <SearchAndFilterBar filters={["All","Repairs","Maintenance","Equipment","Service","Documents","Activity"]} activeFilter={filter} onFilterChange={set}/>
    <ol className="space-y-3 border-l border-border pl-4">{events.map(e=><li key={e.kind+e.id} className="relative"><span className="absolute -left-5 top-1 h-2 w-2 rounded-full bg-primary"/><p className="hh-caption mb-1">{e.date?.slice(0,10)} · {e.kind}</p><div className="hh-group"><Row title={e.title} detail={e.detail} onClick={e.go}/></div></li>)}</ol>
    {!events.length&&<EmptyState icon={History} title="No matching events"/>}
    <p className="hh-caption">From saved records and recent activity. Archived equipment stays in history.</p>
  </Page>
}

export function Contractors(){
  const h=useHarbor(),{data}=h;
  const [query,search]=useState("");
  const [trade,set]=useState("All");
  const list=data.contractors||[];
  const contacts=list.filter(c=>(trade==="All"||c.trade===trade)&&words(query,c.name,c.trade,c.phone,c.email));
  return <Page title="Contractors" action={<AddButton label="Contractor" onClick={()=>h.sheet("contractor")}/>}>
    <p className="hh-caption">{list.length} private {list.length===1?"contact":"contacts"} · Reuse in repairs & service</p>
    <SearchInput value={query} onChange={search} placeholder="Search contractor or trade"/>
    <SearchAndFilterBar filters={["All",...new Set(list.map(c=>c.trade).filter(Boolean))]} activeFilter={trade} onFilterChange={set}/>
    {contacts.map(c=>{
      const latest=data.services?.filter(s=>s.vendor===c.name).sort((a,b)=>b.date.localeCompare(a.date))[0];
      return <Group key={c.id}>
      <Row icon={Wrench} title={c.name} detail={c.trade} onClick={()=>h.sheet("contractor",c.id)}/>
      <div className="p-3 text-sm">
        {c.phone&&<a className="flex min-h-11 items-center gap-2 text-primary" href={"tel:"+c.phone}><Phone size={16}/>{c.phone}</a>}
        {c.email&&<a className="flex min-h-11 items-center gap-2 text-primary" href={"mailto:"+c.email}><Mail size={16}/>{c.email}</a>}
        <p className="hh-caption">Related property · {c.propertyId?propertyName(data,c.propertyId):"None recorded"}</p>
        <p className="hh-caption">{latest?["Last service",latest.date,latest.work,latest.cost?money(Number(latest.cost)):""].filter(Boolean).join(" · "):"No service records"}</p><p className="hh-caption">{c.notes}</p>
      </div>
    </Group>})}
    {!contacts.length&&<EmptyState icon={Wrench} title="No matching contractors" subtitle="Add a private contact to reuse on service records."/>}
    <p className="hh-note">Private directory. Adding a contractor does not contact them or book a visit.</p>
  </Page>
}
export function ContactForm(){
  const h=useHarbor(), old=h.data.contractors?.find(c=>c.id===h.panel?.id);
  const [property,set]=useState(old?.propertyId||"");
  return <form className="hh-form" onSubmit={e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);
    const c:Contractor={id:old?.id||uid("vendor"),propertyId:property,name:read(f,"name"),trade:read(f,"trade"),phone:read(f,"phone"),email:read(f,"email"),notes:read(f,"notes")};
    h.update(d=>({...d,contractors:[...(d.contractors||[]).filter(x=>x.id!==c.id),c]}));h.close();
  }}>
    <h2>{old?"Edit contractor":"Add contractor"}</h2>
    {(["name","trade","phone","email","notes"] as const).map(k=><label key={k}>{k[0].toUpperCase()+k.slice(1)}<input name={k} type={k==="email"?"email":k==="phone"?"tel":"text"} required={k==="name"||k==="trade"} pattern={k==="name"||k==="trade"?".*\\S.*":undefined} defaultValue={old?.[k]}/></label>)}
    <label>Related property<SelectProperty value={property} change={set}/></label>
    <Button type="submit">Save contractor</Button>
    {old&&<Button variant="danger" onClick={()=>{if(confirm("Remove this contact? Service history will remain.")){h.update(d=>({...d,contractors:d.contractors?.filter(c=>c.id!==old.id)}));h.close()}}}>Remove contact</Button>}
  </form>
}

export function DocumentDetail(){
  const h=useHarbor(),d=h.data.docs.find(x=>x.id===h.route?.id);
  const [message,set]=useState("");
  if(!d)return <Page title="Document">Document unavailable</Page>;
  async function file(action:"download"|"share"){
    if(!d?.filePath||!supabase)return;
    set("");
    try{
      if(action==="share"&&!confirm("Create a private link that anyone with the link can open for 60 seconds?"))return;
      const {data,error}=await supabase.storage.from("documents").createSignedUrl(d.filePath,60,action==="download"?{download:d.fileName||d.name}:{});
      if(error)throw error;
      if((await supabase.auth.getSession()).data.session?.user.id!==d.filePath.split("/")[0])return;
      if(action==="share"){
        if(navigator.share)await navigator.share({title:d.name,url:data.signedUrl});
        else {await navigator.clipboard.writeText(data.signedUrl);set("Private link copied. It expires in 60 seconds.")}
      }else{const a=document.createElement("a");a.href=data.signedUrl;a.rel="noreferrer";a.click()}
    }catch(e){if((e as Error).name!=="AbortError")set("Couldn’t access this file. Check your connection and try again.")}
  }
  return <Page title="Document detail">
    <div><h2 className="text-xl font-bold">{d.name}</h2><p className="hh-caption">{[d.type,d.fileName,d.size,d.date].filter(Boolean).join(" · ")}</p></div>
    {!d.filePath&&<div className="grid justify-items-center gap-2 rounded-xl bg-muted p-6 text-muted-foreground"><FileText size={44}/>No file attached</div>}
    {d.filePath&&<button className="grid min-h-56 place-items-center gap-2 rounded-xl bg-secondary p-6 font-semibold text-primary" onClick={()=>h.open(d.filePath!)}><FileText size={54}/>Preview file</button>}
    <Group>{[["Category",d.type],["Property & unit",[propertyName(h.data,d.propertyId),d.unit].filter(Boolean).join(" · ")],["Linked equipment",h.data.assets?.find(a=>a.id===d.assetId)?.name],["Linked repair",h.data.maintenance.find(m=>m.id===d.repairId)?.title],["Recorded amount",d.amount&&money(Number(d.amount))],["Expiration",d.expiry],["Notes",d.notes]].map(([title,value])=>value?<Row key={title} title={title!} detail={value}/>:null)}</Group>
    <p className="hh-note">Recorded amounts do not confirm payment. Files stay private unless shared.</p>
    {d.filePath&&<div className="hh-even"><Button variant="secondary" onClick={()=>file("download")}>Download</Button><Button variant="secondary" onClick={()=>file("share")}>Share</Button></div>}
    {message&&<p role="status">{message}</p>}
    <Button onClick={()=>h.edit({kind:"document",item:d})}>Edit details</Button>
    <Button variant="danger" onClick={()=>h.remove(d.id)}>Remove document record</Button>
  </Page>
}
