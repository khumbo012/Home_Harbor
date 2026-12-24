import React, { useEffect, useState } from "react";
import { Button } from "../components/home-harbor-ui";
import { HarborMark } from "../components/HarborMark";
import { supabase } from "../services";

const stages = {open:"Reported","in-progress":"In progress",resolved:"Resolved"};
type Report = {reference:string;status:keyof typeof stages;submittedAt:string};

export function RequestStatus({token}:{token:string}) {
  const [report,setReport]=useState<Report|null>(null);
  const [error,setError]=useState("");
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    let cancelled=false;
    async function refresh(){
      setReport(null);
      setError("");
      try {
        if (!supabase) throw Error();
        const {data,error}=await supabase.functions.invoke("tenant-intake",{
          body:{action:"track"}, headers:{"x-intake-token":token}
        });
        if(cancelled) return;
        if(error?.context?.status===404) return setError("This private link is no longer available. Contact the property owner.");
        if(error || !data?.reference || !Object.hasOwn(stages,data.status)) throw Error();
        setReport(data);
      } catch {
        if(!cancelled) setError("Couldn’t refresh this request. Please try again.");
      }
    }
    void refresh();
    return ()=>{cancelled=true};
  },[token,revision]);
  return <main className="hh-setup mx-auto max-w-lg space-y-5">
    <div className="flex items-center gap-2 font-semibold text-primary"><HarborMark/>Home Harbor</div>
    <h1 className="text-2xl font-semibold">Maintenance request</h1>
    {report ? <><section className="hh-brief space-y-3">
      <p className="text-sm">Current status</p>
      <h2 className="text-2xl font-semibold">{stages[report.status]}</h2>
      <p className="text-sm">Submitted {new Date(report.submittedAt).toLocaleDateString()}</p>
      <p className="break-all text-xs">Reference {report.reference}</p>
    </section><section className="hh-group p-4"><h2 className="hh-heading">Repair progress</h2><RepairSteps status={report.status}/></section></> : error ? <p role="alert">{error}</p> : <p role="status">Checking request…</p>}
    <Button className="w-full" disabled={!report && !error} onClick={()=>setRevision(v=>v+1)}>Refresh status</Button>
    <p className="text-sm text-muted-foreground">Keep this link private. For immediate danger, contact emergency services.</p>
  </main>;
}

export function RepairSteps({status}:{status:string}){
  const current=Object.keys(stages).indexOf(status);
  return <ol className="hh-steps" aria-label="Repair progress">
    {Object.values(stages).map((name,index)=>
      <li key={name} data-reached={index<=current} aria-current={index===current?"step":undefined}>{name}</li>)}
  </ol>
}
