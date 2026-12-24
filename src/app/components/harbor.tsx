import React from "react";
import {FileText,ChevronRight, type LucideIcon} from "lucide-react";
import {PageHeader} from "./home-harbor-ui";
import type {DocItem} from "../types";
import { useHarbor } from "./harbor-context";
export * from "./harbor-context";
export function Row({icon:Icon,pdf,title,detail,end,onClick}:{icon?:LucideIcon;pdf?:boolean;title:string;detail?:React.ReactNode;end?:React.ReactNode;onClick?:()=>void}){
  const contents=<>{Icon && <span className={pdf?"hh-symbol hh-pdf":"hh-symbol"}><Icon size={19}/></span>}<span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{detail && <span className="hh-caption">{detail}</span>}</span>{end}{onClick && <ChevronRight size={16}/>}</>;
  return onClick?<button type="button" className="hh-line" onClick={onClick}>{contents}</button>:<div className="hh-line">{contents}</div>;
}
export function Group({title,children}:{title?:string;children:React.ReactNode}){
  return <section>{title && <h2 className="hh-heading">{title}</h2>}<div className="hh-group">{children}</div></section>
}
export function Page({title,action,children}:{title:string;action?:React.ReactNode;children:React.ReactNode}){
  const h=useHarbor();
  return <div className="hh-page" data-screen={h.route?.screen}><PageHeader title={title} onBack={h.back} action={action}/><div className="hh-stack">{children}</div></div>
}
export function SelectProperty({value,change,all=true}:{value:string;change:(id:string)=>void;all?:boolean}){
  const {data}=useHarbor();
  return <select className="hh-control" aria-label="Property" name="propertyId" required={!all} value={value} onChange={e=>change(e.target.value)}>
    <option value="">{all?"All properties":"Select property"}</option>
    {data.properties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
  </select>
}
export function FileList({docs}:{docs:DocItem[]}){
  const h=useHarbor();
  return <>{docs.map(d=><Row key={d.id} icon={FileText} pdf={d.mimeType==="application/pdf"||/\.pdf$/i.test(d.fileName||d.name)} title={d.name} detail={[d.type,d.size,d.date].filter(Boolean).join(" · ")} onClick={()=>h.push("document",d.id)}/>)}</>
}

export function SetupProgress({step}:{step:number}){
  return <div className="mx-auto w-44 text-center">
    <div className="mb-1 flex gap-1">{[1,2,3].map(n=><span key={n} className={"h-1.5 flex-1 rounded-full "+(step>=n?"bg-primary":"bg-secondary")}/>)}</div>
    <span className="hh-caption">Step {step} of 3</span>
  </div>
}
