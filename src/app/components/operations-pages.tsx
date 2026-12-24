import { plans, storageLabel } from "../domain/plans";
import React,{useState} from "react";
import {Bell,Settings,Users,FileText,Wrench,HelpCircle,MessageSquare,Shield,Wallet,Building2,Fan,Plus,Link2,CheckCircle2,Calendar,ClipboardCheck,Upload,BookOpen,Clock,Mail,Phone,History,AlertTriangle,CloudOff,ChevronRight} from "lucide-react";
import {Button,EmptyState,PageHeader,SearchAndFilterBar} from "./home-harbor-ui";
import {SetupProgress,Group,Page,Row,useHarbor,SelectProperty,FileList} from "./harbor";
import {HarborMark} from "./HarborMark";
import {intervals,templates} from "../schedules.mjs";
import {propertyName,money,daysUntil,formatReminderTiming} from "../utils";

function initials(name:string){return name.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase()}

export function More(){
  const h=useHarbor(),d=h.data;
  const units=d.properties.reduce((n,p)=>n+p.units,0);
  return <div className="hh-page"><PageHeader title="More" action={<span className="flex items-center gap-1 font-semibold text-primary"><HarborMark size={28}/>Home Harbor</span>}/>
    <div className="hh-stack">
      <Group><button className="hh-line" onClick={()=>h.push("profile")}>
        <span className="hh-profile">{initials(h.profile.name||"Owner")}</span>
        <span className="min-w-0 flex-1"><strong>{h.profile.name||"My account"}</strong><span className="hh-caption">{h.profile.email} · {d.properties.length} {d.properties.length===1?"property":"properties"} · {units} {units===1?"unit":"units"}</span></span><ChevronRight size={16}/>
      </button></Group>
      <Group title="Rental operations">
        <Row icon={Users} title="Tenants & leases" end={d.tenants.length} onClick={()=>h.nav("tenants")}/>
        <Row icon={FileText} title="Documents" end={d.docs.length} onClick={()=>h.nav("documents")}/>
        <Row icon={Wrench} title="Contractors" end={d.contractors?.length||0} onClick={()=>h.push("contractors")}/>
        <Row icon={Fan} title="Equipment & systems" end={d.assets?.length||0} onClick={()=>h.push("equipment")}/>
        <Row icon={History} title="Property history" onClick={()=>h.push("history")}/>
      </Group>
      <Group title="Account & preferences">
        <Row icon={Bell} title="Notifications" end={h.reminders.filter(r=>!d.readAlerts?.includes(r.id)).length} onClick={()=>h.push("alerts")}/>
        <Row icon={Settings} title="Settings" onClick={()=>h.nav("settings")}/>
        <Row icon={Wallet} title="Subscription & billing" onClick={()=>h.push("billing")}/>
      </Group>
      <Group title="Support">
        <Row icon={HelpCircle} title="Help & support" onClick={()=>h.settings("support")}/>
        <Row icon={MessageSquare} title="Send feedback" onClick={()=>h.settings("feedback")}/>
        <Row icon={Shield} title="Privacy & security" onClick={()=>h.settings("privacy")}/>
      </Group>
      <Button variant="danger" onClick={h.signOut}>Sign out</Button>
    </div>
  </div>
}

export function Quick(){
  const h=useHarbor();
  const [id,set]=useState(h.panel?.id||h.data.properties[0]?.id||"");
  return <div className="hh-form">
    <h2>Quick actions</h2>
    <label className="hh-note">Prefill property<SelectProperty value={id} change={set}/></label>
    <Group>
      <Row icon={Wrench} title="Record a repair" detail="Log an issue or update" onClick={()=>h.add("maintenance",id)}/>
      <Row icon={ClipboardCheck} title="Create a task" detail="One-time or recurring maintenance" onClick={()=>h.add("task",id)}/>
      <Row icon={Building2} title="Add a property" detail="Create a new rental property record" onClick={()=>h.add("property")}/>
      <Row icon={Users} title="Add a tenant" detail="Save contact info and lease dates" onClick={()=>h.add("tenant",id)}/>
      <Row icon={Upload} title="Upload a document" detail="Store leases, invoices or warranties" onClick={()=>h.add("document",id)}/>
      <Row icon={Fan} title="Add equipment" detail="Track appliances or shared systems" onClick={()=>h.sheet("assetForm",id)}/>
      <Row icon={BookOpen} title="Record service" detail="Log completed equipment maintenance" onClick={()=>h.sheet("service",h.data.assets?.find(a=>a.propertyId===id && a.status==="Active")?.id)}/>
    </Group>
  </div>
}

export function Alerts(){
  const h=useHarbor(),read=h.data.readAlerts||[];
  const mark=(ids:string[])=>h.update(d=>({...d,readAlerts:[...new Set([...(d.readAlerts||[]),...ids])]}));
  const unseen=h.reminders.filter(r=>!read.includes(r.id));
  return <Page title="Notifications" action={<button aria-label="Notification preferences" className="grid place-items-center text-primary" onClick={()=>h.push("preferences")}><Settings/></button>}>
    <div className="flex items-center justify-between"><span className="hh-caption">{unseen.length} unread · {new Date().toLocaleDateString()}</span><Button variant="ghost" disabled={!unseen.length} onClick={()=>mark(unseen.map(r=>r.id))}>Mark all as read</Button></div>
    {["Unread","Read"].map((label,i)=>{
      const rows=h.reminders.filter(r=>read.includes(r.id)===!!i);
      return rows.length?<Group key={label} title={label}>{rows.map(r=><Row key={r.id} icon={r.severity==="high"?AlertTriangle:Bell} title={r.title} detail={<><span className="mr-2 inline-block rounded-full bg-secondary px-2 py-1 font-semibold capitalize text-primary">{r.tab}</span>{r.detail}</>}
        onClick={()=>{mark([r.id]);h.nav(r.tab)}}/>)}</Group>:null;
    })}
    {!h.reminders.length && <EmptyState icon={Bell} title="No current alerts"/>}
    <p className="hh-caption">Reading an alert does not resolve a task or repair.</p>
  </Page>
}

export function Preferences(){
  const h=useHarbor(),prefs=h.data.preferences||{};
  const set=(key:string,value:boolean|string)=>h.update(d=>({...d,preferences:{...d.preferences,[key]:value}}));
  return <Page title="Notification preferences">
    <p className="hh-caption">Configure alerts for your rental operations.</p>
    <Group title="Delivery channels">
      <Row icon={Bell} title="In-app notifications" detail="Available in the notification center"/>
      <Row icon={Phone} title="Browser notifications" end={h.notifications?"On":"Off"} onClick={h.toggleNotifications}/>
      <Row icon={Mail} title="Email notifications" detail="Unavailable"/>
    </Group>
    <Group title="Notification categories">{[["requests","New maintenance requests"],["maintenance","Repair follow-ups"],["task","Upcoming maintenance tasks"],["overdue","Overdue tasks"],["lease","Lease expiration reminders"],["document","Document expiration reminders"],["warranty","Equipment warranty reminders"]].map(([k,title])=>
      <label className="hh-line" key={k}><span className="flex-1">{title}</span><input type="checkbox" checked={prefs[k]!==false} onChange={e=>set(k,e.target.checked)}/></label>)}</Group>
    <Group title="Schedule & timing">
      <label className="hh-line"><Clock/><span className="flex-1">Quiet hours · 10 PM – 7 AM</span><input type="checkbox" checked={!!prefs.quiet} onChange={e=>set("quiet",e.target.checked)}/></label>
      <label className="hh-line">Task reminder window<select className="ml-auto min-h-11 bg-card" value={String(prefs.days||"14")} onChange={e=>set("days",e.target.value)}>{[1,3,7,14,30].map(n=><option key={n} value={n}>{n} days</option>)}</select></label>
    </Group>
    <p className="hh-caption">Browser alerts use device time and require the app to be open. Quiet hours do not hide in-app alerts. No emergency monitoring.</p>
  </Page>
}

export function Billing(){
  const h=useHarbor(),[annual,set]=useState(false);
  const units=h.data.properties.reduce((n,p)=>n+p.units,0);
  const route=h.route?.screen;
  const fit=plans.find(plan=>units<=plan.count);
  const limitView=route==="limit";
  if(route==="cancel")return <Page title="Manage cancellation">

    <Group><Row title="Subscription" end="Not connected"/><Row title="Current portfolio" end={units+(units===1?" rental unit":" rental units")}/></Group>
    <p className="hh-caption">No billing provider is connected. Subscription changes are unavailable.</p>
    <Group title="What happens when paid access ends?">
      <Row icon={Calendar} title="Access through the confirmed billing period"/>
      <Row icon={Shield} title="Existing records are preserved"/>
      <Row icon={Wrench} title="Existing maintenance stays accessible"/>
      <Row icon={FileText} title="Export portfolio data" onClick={h.exportData}/>
    </Group>
    <p className="hh-note">Canceling renewal does not delete your account.</p>
    <Button onClick={h.back}>Back to billing</Button><Button disabled variant="danger">Confirm cancellation</Button>
  </Page>;
  if(route==="billing")return <Page title="Subscription & billing">
    <Group><div className="hh-line"><span className="hh-symbol"><HarborMark/></span><div><strong>Home Harbor</strong><span className="hh-caption">Billing is not connected. Plans are provisional.</span></div></div></Group>
    <Group title="Current usage"><div className="p-3 text-sm"><div className="flex justify-between"><strong>Rental units</strong><span>{units}{fit&&" of "+fit.count+" on "+fit.name}</span></div>
      {fit&&<progress aria-label="Units compared with proposed plan" className="w-full" max={fit.count} value={units}/>}</div><Row icon={FileText} title="Documents" detail="Storage usage unavailable" end={h.data.docs.length}/></Group>
    <Group title="Manage subscription">
      <Row title="View available plans" onClick={()=>h.push("plans")}/>
      <Row title="Compare unit limits" onClick={()=>h.push("limit")}/>
      <Row title="Payment method" detail="Provider connection required"/>
      <Row title="Billing history" detail="Unavailable"/>
    </Group>
    <Group title="Support & terms"><Row title="Terms of use" onClick={()=>h.settings("terms")}/><Row title="Billing support" onClick={()=>h.settings("support")}/></Group>
    <Button variant="secondary" onClick={()=>h.push("cancel")}>Manage cancellation</Button>
  </Page>;
  return <Page title={route==="limit"?"Unit limits":"Plans & pricing"}>
    <h2 className="text-2xl font-bold">{limitView?"Your portfolio is growing.":"Room to grow with your rentals."}</h2>
    <p className="hh-note">{units} rental {units===1?"unit":"units"} · Proposed plans only. Purchases are unavailable.</p>
    <div className="hh-even">{["Monthly","Annual"].map((name,i)=><Button key={name} variant={annual===!!i?"primary":"secondary"} onClick={()=>set(!!i)}>{name}</Button>)}</div>
    <div className={limitView?"hh-even":"grid gap-3"}>{plans.filter(plan=>!limitView||plan.id!=="free").map(({name,count,storageMB,month,year})=><section className={"rounded-xl border bg-card p-3 "+(name===fit?.name?"border-primary ring-1 ring-primary":"border-border")} key={name}>
      {name===fit?.name&&<p className="mb-2 text-xs font-semibold text-primary">Fits your portfolio</p>}
      <div className="flex items-start justify-between"><h2 className="hh-heading">{name}</h2><strong>{annual?year:month}/{annual?"yr":"mo"}</strong></div>
      <p className="hh-caption py-2">Up to {count} {count===1?"unit":"units"} · {storageLabel(storageMB)} storage</p>
      {route==="limit"&&<div className="pt-2"><progress className="w-full accent-primary" max={count} value={Math.min(units,count)}/><p>{units>count?(units-count)+" units above this limit":(count-units)+" more units would fit"}</p></div>}
    </section>)}</div>
    {limitView?<p className="hh-note">Portfolio adds {plans[2].count-plans[1].count} rental units and {storageLabel(plans[2].storageMB-plans[1].storageMB)} of storage compared with Plus. Your existing properties and records stay accessible.</p>:
      <Group title="Included in every plan"><div className="hh-even p-3 text-sm">{["Repair management","Equipment tracking","Tenant requests","Property history","Tasks & recurring","Contractor directory","Tenants & leases","Account export"].map(x=><span key={x}>✓ {x}</span>)}</div></Group>}
    {limitView&&<Button variant="secondary" onClick={h.back}>Not now</Button>}
    <Button onClick={()=>h.nav("properties")}>Manage existing properties</Button>
  </Page>
}

export function TenantPages(){
  const h=useHarbor(),{data,route}=h;
  const t=data.tenants.find(t=>t.id===route?.id);
  if(!t)return <Page title="Tenant">Tenant unavailable</Page>;
  const p=propertyName(data,t.propertyId)+" · "+t.unit;
  const lease=t.leaseEnd?formatReminderTiming(daysUntil(t.leaseEnd)):"No end date";
  const docs=data.docs.filter(d=>d.propertyId===t.propertyId && d.tenantName && d.tenantName===t.name);
  const mode=route?.screen;
  const requests=h.requests.filter(r=>r.propertyId===t.propertyId && r.unit===t.unit);
  const active=requests.filter(r=>r.status!=="resolved");
  const related=data.tasks.filter(task=>task.propertyId===t.propertyId&&task.type==="lease"&&(!task.unit||task.unit===t.unit));
  if(mode==="lease")return <Page title="Lease detail">
    <h2 className="text-xl font-semibold">{p}</h2>
    <div className="hh-brief"><p>Lease expiration</p><h2 className="my-2 text-2xl font-semibold">{t.leaseEnd||"Not recorded"}</h2>{lease}</div>
    <p className="hh-note hh-warning">Informational reminder only. No notice or automatic tenancy change.</p>
    <Group><Row title="Current status" detail={t.status}/><Row title="Lease term" detail={(t.leaseStart||"Unknown")+" – "+(t.leaseEnd||"Open")}/><Row title="Contractual rent" detail={money(t.rent)+"/month"}/><Row title="Renewal decision" detail={t.history?.at(-1)?.choice||"No decision recorded"}/></Group>
    {!!docs.length&&<Group title="Lease documents"><FileList docs={docs.filter(d=>d.type==="lease")}/></Group>}
    {!!related.length&&<Group title="Related tasks">{related.map(task=><Row key={task.id} icon={Calendar} title={task.title} detail={task.dueDate} onClick={()=>h.push("task",task.id)}/>)}</Group>}
    {!!t.history?.length&&<Group title="Activity history">{t.history.slice().reverse().map(d=><Row key={d.id} title={d.choice} detail={d.recordedOn+" · "+(d.note||"Recorded")} />)}</Group>}
    <Button onClick={()=>h.renew(t)}>Record renewal decision</Button>
  </Page>;
  if(mode==="activation"||mode==="linkReady"||mode==="link")return <Page title={mode==="activation"?"Activate maintenance requests":mode==="linkReady"?"Maintenance link ready":"Maintenance link"}>
    {mode!=="link"&&<SetupProgress step={3}/>}
    {mode==="activation"&&<p className="hh-caption">Share a private link so tenants can report repairs with photos. No app or account needed.</p>}
    {mode==="linkReady"&&<div className="grid justify-items-center gap-2 text-center text-primary"><CheckCircle2 size={48}/><h2 className="text-xl font-semibold">Link ready to share</h2>
      <span className="rounded-full bg-[var(--hh-success-bg)] px-3 py-1 text-sm font-semibold text-[var(--hh-success)]">Generated</span>
      <p className="hh-caption">Private link · ••••••••</p>
      <p className="hh-caption">Send the link to your tenant to finish setup. Delivery isn’t tracked.</p></div>}
    <Group><Row icon={Link2} title={p} detail={t.name+" · Private submission link"}/></Group>
    {mode==="activation"&&<div className="rounded-xl border border-border bg-muted p-4">
      <p className="hh-caption mb-3 text-center">Preview of tenant request page</p>
      <div className="mx-auto grid max-w-64 gap-3 rounded-xl border border-border bg-card p-4 text-sm">
        <span className="flex items-center gap-1 font-semibold text-primary"><HarborMark size={20}/>Home Harbor</span>
        <strong>Report a maintenance issue</strong><span className="hh-caption">Plumbing · Heating · Electrical</span>
        <span className="rounded-lg border border-border p-2 text-muted-foreground">Describe what’s happening…</span>
        <span className="hh-caption">+ Add photo</span><span className="rounded-lg bg-primary p-2 text-center text-primary-foreground">Submit request</span>
      </div>
    </div>}
    {mode==="link"&&<Group title="Private submission link"><Row icon={Shield} title="Unit only" detail={p}/><Row title="Last submission for this unit" detail={requests.map(r=>r.createdAt).sort().at(-1)?.slice(0,10)||"None recorded"}/></Group>}
    <p className="hh-note">Anyone with this link can submit a request for this unit. It does not reveal the lease, rent, other requests or documents. Nothing is sent automatically.</p>
    {h.linkFailure===t.id&&<p role="alert" className="rounded-xl bg-[var(--hh-urgent-bg)] p-3 text-sm text-[var(--hh-urgent)]">The link service couldn’t confirm this action. Check your connection and try again.</p>}
    {mode==="activation"?<Button disabled={h.linkPending} onClick={()=>h.manage(t,"unit-copy")}>{h.linkPending?"Generating…":"Generate and copy link"}</Button>:<>
      <div className="hh-even"><Button onClick={()=>h.manage(t,"unit-copy")}>Copy link</Button><Button variant="secondary" onClick={()=>h.manage(t,"share")}>Share link</Button></div>
      <Button variant="secondary" onClick={()=>h.manage(t,"preview")}>Preview tenant portal</Button>
      {mode==="link"&&<Group title="Manage access"><Row title="Replace link" onClick={()=>h.manage(t,"unit-replace")}/><Row title="Disable link" onClick={()=>h.manage(t,"unit-revoke")}/></Group>}
      <p className="hh-caption">Opening, copying or sharing issues a link if none exists. Replacing or disabling it invalidates previous copies and related tracking links.</p>
    </>}
    <Button variant="ghost" onClick={()=>h.nav("dashboard")}>{mode==="activation"?"Skip for now":mode==="linkReady"?"Finish setup":"Return to Today"}</Button>
  </Page>;
  return <Page title="Tenant profile" action={<Button variant="ghost" onClick={()=>h.edit({kind:"tenant",item:t})}>Edit</Button>}>
    <div className="flex items-center gap-3"><span className="hh-profile">{initials(t.name)}</span><div><h2 className="text-xl font-semibold">{t.name}</h2><p className="hh-caption">{p} · {t.status}</p></div></div>
    <Group>{t.phone&&<div className="hh-line"><Phone size={17}/><a href={"tel:"+t.phone}>{t.phone}</a><a className="ml-auto text-primary" href={"sms:"+t.phone}>Text</a></div>}{t.email&&<a className="hh-line" href={"mailto:"+t.email}><Mail size={17}/>{t.email}</a>}</Group>
    <div className="hh-actions text-primary">{t.phone&&<><a href={"tel:"+t.phone}>Call</a><a href={"sms:"+t.phone}>Text</a></>}{t.email&&<a href={"mailto:"+t.email}>Email</a>}</div>
    <Group title="Lease summary"><Row title="Lease dates" detail={[t.leaseStart,t.leaseEnd].filter(Boolean).join(" – ")||"Not recorded"}/><Row title="View lease" detail={lease+" · "+money(t.rent)+"/mo"} onClick={()=>h.push("lease",t.id)}/></Group>
    <Group title="Maintenance request link"><Row icon={Link2} title="Manage maintenance link" onClick={()=>h.push("link",t.id)}/>
      <div className="hh-even p-2"><Button variant="secondary" onClick={()=>h.manage(t,"share")}>Share link</Button><Button variant="secondary" onClick={()=>h.manage(t,"unit-copy")}>Copy link</Button></div>
    </Group>
    <Group title={"Active repairs ("+active.length+")"}>{active.map(r=><Row key={r.id} icon={Wrench} title={r.title} detail={r.status} onClick={()=>h.review(r)}/>)}<Row icon={Wrench} title="Record repair" onClick={()=>h.add("maintenance",t.propertyId)}/></Group>
    {!!docs.length&&<Group title="Documents"><FileList docs={docs}/></Group>}
    {t.notes&&<p className="hh-note">{t.notes}</p>}
  </Page>
}

export function TasksExtra(){
  const h=useHarbor();
  const [id,set]=useState(h.route?.id||"");
  const [filter,change]=useState("All");
  if(h.route?.screen==="templates")return <Page title="Maintenance templates">
    <p className="hh-note">Choose a suggestion to customize. Nothing is created until you save.</p>
    <SelectProperty value={id} change={set}/>
    <SearchAndFilterBar filters={["All","Maintenance","Inspection","Lease"]} activeFilter={filter} onFilterChange={change}/>
    <Group>{templates.map(([name,type,repeat],i)=>(filter==="All"||filter.toLowerCase()===type)&&<Row key={name} icon={Calendar} title={name} detail={type+" · "+(intervals[repeat]||"Once")} end={<span className="rounded-lg border border-border p-2 text-xs text-primary">+ Add</span>} onClick={()=>h.add("task",id,undefined,i)}/>)}</Group>
  </Page>;
  const t=h.data.tasks.find(t=>t.id===id);
  if(!t)return <Page title="Task detail">No longer available</Page>;
  return <Page title="Task detail">
    <div><h2 className="text-2xl font-semibold">{t.title}</h2><p className="hh-caption">{[propertyName(h.data,t.propertyId),t.unit,t.type].filter(Boolean).join(" · ")}</p></div>
    <div className="hh-brief"><p>{t.status==="done"?"Completed":"Task reminder"}</p><h2 className="my-2 text-xl font-semibold">{t.completedOn||t.dueDate}</h2>{t.status!=="done"&&"No vendor booking is implied."}</div>
    {t.status==="pending"&&<p className="hh-note">Reminder only. This task does not schedule a contractor visit.</p>}
    <Group><Row title="Property & units" detail={[propertyName(h.data,t.propertyId),t.unit].filter(Boolean).join(" · ")}/><Row title="Recurrence" detail={intervals[t.repeat||""]||"Once"}/><Row title="Priority" detail={t.priority}/>{t.assetId&&<Row title="Linked equipment" detail={h.data.assets?.find(a=>a.id===t.assetId)?.name} onClick={()=>h.push("asset",t.assetId)}/>}</Group>
    <Group title="Notes & attachments"><Row title={t.notes||"No notes recorded"}/>{t.assetId&&<FileList docs={h.data.docs.filter(d=>d.assetId===t.assetId)}/>}</Group>{t.completionNote&&<p className="hh-note">{t.completionNote}</p>}
    {!t.completedOn&&<div className="hh-even"><Button variant="secondary" onClick={()=>h.edit({kind:"task",item:t})}>Edit / reschedule</Button><Button onClick={()=>{h.back();h.complete(t.id)}}>{t.status==="done"?"Reopen":"Mark complete"}</Button></div>}
  </Page>
}

export function Profile(){
  const h=useHarbor();
  return <Page title="Edit profile"><form className="hh-form" onSubmit={e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);
    h.saveProfile({...h.profile,name:String(f.get("name")).trim(),portfolioName:String(f.get("portfolio")).trim()});h.back();
  }}>
    <label>Full name<input required name="name" defaultValue={h.profile.name}/></label>
    <label>Portfolio name<input required name="portfolio" defaultValue={h.profile.portfolioName}/></label>
    <p className="hh-caption">Sign-in email · {h.profile.email}</p><Button type="submit">Save profile</Button>
  </form></Page>
}
export function Offline(){
  const h=useHarbor();
  return <Page title="Sync status">
    {h.sync==="saved"?<p role="status" className="hh-note">Cloud synced</p>:<>
      <div className="hh-note hh-warning"><CloudOff/><h2 className="font-semibold">Changes haven’t synced</h2>Keep the app open and reconnect to save your latest changes.</div>
      <Group title="Your current workspace"><Row icon={Building2} title="Properties" end={h.data.properties.length}/><Row icon={Wrench} title="Repair records" end={h.data.maintenance.length}/><Row icon={ClipboardCheck} title="Tasks" end={h.data.tasks.length}/></Group>
      <p className="hh-caption">Changes may be lost if you close this window before syncing. Export a copy to keep your current records.</p>
      <Button onClick={h.retry}>Retry sync</Button>
      <Button variant="secondary" onClick={h.exportData}>Export current data</Button></>}
    <Button variant="ghost" onClick={h.back}>Continue editing</Button>
  </Page>
}
