import { ChevronLeft, Minus, Plus } from "lucide-react";
import React,{ useState } from "react";
import { HarborMark } from "../components/HarborMark";
import { SetupProgress } from "../components/harbor";
import { Button } from "../components/home-harbor-ui";
import type { OnboardingSetup } from "../types";

import { Field, inputClass } from "./Fields";

export function OnboardingFlow({ email, onComplete, name="" }: { name?:string; email:string; onComplete:(setup:OnboardingSetup)=>void }) {
  const [step,setStep] = useState(name.trim()?1:0);
  const [owner,setOwner] = useState(name);
  const [portfolioName,setPortfolioName] = useState("My rental portfolio");
  const [property,setProperty] = useState({name:"",address:"",city:"",propertyType:"Single-family",units:1,imageUrl:""});
  const [tenant,setTenant] = useState({name:"",unit:"1",phone:"",email:"",leaseStart:"",leaseEnd:"",rent:""});
  const titles = ["Your rentals. Under control.","Add your first property","Add your first tenant"];
  const finish = (includeTenant:boolean) => onComplete({
    mode:"fresh", profile:{name:owner.trim(),email,portfolioName:portfolioName.trim() || "My rental portfolio"},
    property:{...property,name:property.name.trim(),address:property.address.trim(),city:property.city.trim()},
    tenant:includeTenant ? {...tenant,name:tenant.name.trim(),rent:Number(tenant.rent)} : undefined
  });
  return <main className="hh-setup mx-auto max-w-lg">
    {step===0?<div className="flex items-center gap-2 text-xl font-semibold text-primary"><HarborMark/>Home Harbor</div>:<div className="relative flex items-center justify-center">
      <button className="absolute left-0 grid size-11 place-items-center text-primary" aria-label="Back" onClick={()=>setStep(step-1)}><ChevronLeft/></button>
      <SetupProgress step={step}/>
    </div>}
    <h1 className="my-4 text-2xl font-semibold">{titles[step]}</h1>
    <form key={step} className="space-y-4" onSubmit={event=>{
      event.preventDefault();
      if(step===2) finish(true);
      else {setStep(step+1);window.scrollTo(0,0)}
    }}>
      {step===0 && <>
        <p className="text-sm text-muted-foreground">Set up your portfolio to see repairs, lease dates and upcoming tasks together.</p>
        <Field label="Full name"><input required pattern=".*\S.*" autoComplete="name" className={inputClass} value={owner} onChange={e=>setOwner(e.target.value)}/></Field>
        <Field label="Portfolio name"><input className={inputClass} value={portfolioName} onChange={e=>setPortfolioName(e.target.value)}/></Field>
        <p className="text-sm text-muted-foreground">{email}</p>
      </>}
      {step===1 && <>
        <p className="hh-caption">Just the basics to organize your units and deadlines.</p>
        {(["name","address","city"] as const).map((key,i)=><Field key={key} label={["Property name","Property address","City / ZIP"][i]}>
          <input required pattern=".*\S.*" className={inputClass} value={property[key]} onChange={e=>setProperty({...property,[key]:e.target.value})}/>
        </Field>)}
        <fieldset><legend className="mb-2 text-sm font-semibold">Property type</legend>
          <div className="grid grid-cols-2 gap-2">{["Single-family","Condo","Townhome","Multi-unit"].map(type=>
            <button key={type} type="button" aria-pressed={property.propertyType===type}
              className={"min-h-12 rounded-xl border border-border text-sm "+(property.propertyType===type?"bg-primary text-primary-foreground":"bg-card")}
              onClick={()=>setProperty({...property,propertyType:type,units:type==="Multi-unit"?Math.max(2,property.units):1})}>{type}</button>)}</div>
        </fieldset>
        {property.propertyType==="Multi-unit" && <fieldset>
          <legend className="mb-2 text-sm font-semibold">Rental units</legend>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Remove unit" className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary disabled:opacity-50" disabled={property.units<=2} onClick={()=>setProperty({...property,units:property.units-1})}><Minus size={18}/></button>
            <input aria-label="Rental units" type="number" min="2" required className={inputClass+" text-center"} value={property.units || ""} onChange={e=>setProperty({...property,units:Number(e.target.value)})}/>
            <button type="button" aria-label="Add unit" className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary" onClick={()=>setProperty({...property,units:Math.max(2,property.units+1)})}><Plus size={18}/></button>
          </div>
        </fieldset>}
        <Field label="Property photo URL (optional)"><input className={inputClass} value={property.imageUrl} type="url" placeholder="https://" onChange={e=>setProperty({...property,imageUrl:e.target.value})}/></Field>
        <p className="hh-caption text-center">No valuations, mortgages or bank accounts required.</p>
      </>}
      {step===2 && <>
        <p className="rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">{property.name} · {property.units} {property.units===1?"unit":"units"}</p>
        <div className="hh-tenant-fields">{(["name","unit","phone","email","leaseStart","leaseEnd","rent"] as const).map((key,i)=>
          <React.Fragment key={key}>{i===4&&<h2 className="col-span-full border-t border-border pt-4 font-semibold">Lease details</h2>}<Field label={["Tenant name","Unit","Phone (optional)","Email (optional)","Lease start (optional)","Lease end (optional)","Monthly contractual rent (optional)"][i]}>
            <input className={inputClass} required={i<2} type={["text","text","tel","email","date","date","number"][i]}
              min={i===6?"0":i===5?tenant.leaseStart:undefined} step={i===6?"0.01":undefined}
              value={tenant[key]} onChange={e=>setTenant({...tenant,[key]:e.target.value})}/>
          </Field></React.Fragment>)}</div>
        <p className="hh-note">Saved privately to your account. No invitation is sent.</p>
      </>}
      <Button type="submit" disabled={step===2 && (!tenant.name.trim() || !tenant.unit.trim())} className="w-full">{step===2?"Add tenant":"Continue"}</Button>
      {step===2 && <Button variant="secondary" className="w-full" onClick={()=>finish(false)}>Skip for now</Button>}

    </form>
  </main>;
}
