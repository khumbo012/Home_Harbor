import { Camera, CheckCircle2, Lock, Unlink } from "lucide-react";
import React,{ useState } from "react";
import { HarborMark } from "../components/HarborMark";
import { Group, Row } from "../components/harbor";
import { Button } from "../components/home-harbor-ui";
import { AvailabilityFields, readWindows } from "../repairs/AvailabilityFields";
import { tenantIntake } from "../services";
import type { TenantRequest } from "../types";

import { Field, inputClass } from "./Fields";

export function TenantRequestScreen({ route }: { route: { token: string } }) {
  const [category,setCategory] = useState("");
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [tracking,setTracking] = useState("");
  const [reference,setReference] = useState("");
  const [retryKey] = useState(()=>crypto.randomUUID());
  const [message, setMessage] = useState("");
  const [summary,setSummary]=useState<Record<string,string>>({});
  const [photo,setPhoto]=useState<File>();
  const [preview,setPreview]=useState("");
  const alertRef=React.useRef<HTMLDivElement>(null);
  React.useEffect(()=>{if(message)alertRef.current?.focus()},[message,saving]);
  React.useEffect(()=>{
    if(!photo || !["image/png","image/jpeg","image/webp"].includes(photo.type)||photo.size>5242880){setPreview("");return}
    const url=URL.createObjectURL(photo);setPreview(url);return ()=>URL.revokeObjectURL(url);
  },[photo]);
  if (!route.token) return <main className="hh-portal">
    <header className="justify-center"><HarborMark/>Home Harbor</header>
    <section className="my-16 grid justify-items-center gap-4 text-center">
      <span className="hh-profile"><Unlink/></span>
      <h1 className="text-2xl font-semibold">This maintenance link is no longer available.</h1>
      <p>Contact your landlord or property manager to request an updated link.</p>
    </section>
    <Group><Row icon={Lock} title="No maintenance request has been submitted." detail="Links can expire or stop working after being replaced or disabled."/></Group>
    <p className="hh-note hh-warning">For an immediate threat to life or safety, contact local emergency services.</p>
    <a className="block py-4 text-center text-primary" href="/privacy">Privacy policy</a>
  </main>;
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");

    try {
      const form = new FormData(event.currentTarget);
      const body = new FormData();
      const file = form.get("file");
      if (file instanceof File && file.name) {
        if (!file.size || file.size > 5 * 1024 * 1024) throw new Error("Choose a nonempty file up to 5 MB.");
        body.set("file", file);
      }
      body.set("details", JSON.stringify({
        website: form.get("website"),
        unit: String(form.get("unit") || ""),
        tenantName: String(form.get("tenantName") || ""),
        tenantEmail: String(form.get("tenantEmail") || ""),
        tenantPhone: String(form.get("tenantPhone") || ""),
        title: String(form.get("title") || ""),
        description: [category, String(form.get("description") || "")].filter(Boolean).join("\n"),
        urgency: form.get("urgency") as TenantRequest["urgency"],
        permissionToEnter: form.get("permissionToEnter") === "yes",
        preferredTimes: String(form.get("preferredTimes") || ""),
        availabilityWindows: form.get("autoBookingConsent") === "on" ? readWindows(form) : [],
        autoBookingConsent: form.get("autoBookingConsent") === "on",
      }));
      const receipt = await tenantIntake(body, route.token, retryKey);
      setReference(receipt.reference || "");
      setTracking(receipt.tracking || "");

      setSummary(Object.fromEntries(["title","unit","description","preferredTimes","permissionToEnter"].map(key=>[key,String(form.get(key)||"")])));
      setSubmitted(true);
      window.scrollTo(0,0);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Request could not be sent.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <main className="hh-portal">
        <header><HarborMark/>Home Harbor</header>
        {submitted ? (
          <section>
            <div className="my-6 grid justify-items-center gap-3 text-center">
              <span className="hh-profile"><CheckCircle2 size={32}/></span>
              <h1 role="status" className="text-2xl font-semibold">Request submitted</h1>
              <p className="hh-caption">Your report is available to the property owner.</p>
            </div>
            <Group>
              {reference&&<Row title={"Reference "+reference} end={<span className="text-xs text-primary">Submitted</span>}/>}
              <Row title="Unit" detail={summary.unit}/>
              <Row title={summary.title||"Issue"} detail={summary.description}/>
              {preview&&<img className="m-3 size-20 rounded-lg object-cover" alt="Submitted attachment" src={preview}/>}
              {summary.preferredTimes&&<Row title="Preferred time" detail={summary.preferredTimes}/>}
              <Row title="Entry permission" detail={summary.permissionToEnter==="yes"?"Entry allowed":"Contact me before entering"}/>
            </Group>
            <p className="hh-note"><strong>What happens next</strong><br/>The owner can review your request. {tracking&&"Save your private link for status updates."} For immediate danger, contact emergency services.</p>
            {tracking && <a className="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground" target="_blank" rel="noopener noreferrer" href={"/request/#track/"+tracking}>View request status</a>}
            <Button className="mt-4 w-full" variant="secondary" onClick={()=>location.reload()}>Submit another request</Button>
          </section>
        ) : (
          <form onSubmit={submit}>
            {message&&<div ref={alertRef} role="alert" tabIndex={-1} className="mb-4 rounded-xl border border-[var(--hh-urgent-border)] bg-[var(--hh-urgent-bg)] p-4 text-sm text-[var(--hh-urgent)]">
              <strong>Submission hasn’t been confirmed.</strong><p>{message}</p><p>Your entries are still here. Review them and retry.</p>
            </div>}
            <h1 className="mt-2 text-2xl font-semibold leading-tight text-foreground">Report a maintenance issue</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Sent privately to your property owner. No account needed.</p>

            <p className="mt-4 rounded-xl bg-[var(--hh-warning-bg)] p-3 text-sm text-[var(--hh-warning)]">For immediate danger, contact local emergency services. This form is not monitored for emergencies.</p>
            <div className="mt-6 space-y-3">
              <fieldset><legend className="mb-2 text-sm font-semibold">Category (optional)</legend>
                <div className="grid grid-cols-2 gap-2 min-[380px]:grid-cols-3">{["Plumbing","Heating & AC","Electrical","Appliances","Exterior","Other"].map(item=>
                  <button type="button" key={item} aria-pressed={category===item} onClick={()=>setCategory(category===item?"":item)}
                    className="min-h-11 rounded-xl border border-border px-3 text-sm aria-pressed:bg-[var(--hh-primary)] aria-pressed:text-white">{item}</button>)}</div>
              </fieldset>
              <Field label="Issue title"><input name="title" required className={inputClass} placeholder="Kitchen sink is leaking" /></Field>
              <Field label="What happened?"><textarea name="description" required rows={4} className={inputClass} placeholder="Describe the issue, when it started, and anything the owner should know." /></Field>
              <div className="flex items-center gap-3">
                {preview&&<img className="size-20 rounded-lg object-cover" alt="Selected attachment" src={preview}/>}
                <label className="relative flex min-h-16 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-card p-2 text-sm focus-within:ring-2">
                  <Camera size={18}/>{photo?.name||"Add photo or PDF (up to 5 MB)"}
                  <input aria-label="Photo or PDF (up to 5 MB)" className="absolute inset-0 h-full w-full opacity-0" name="file" type="file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" onChange={e=>setPhoto(e.target.files?.[0])}/>
                </label>
                {photo&&<button className="min-h-11 text-sm text-primary" type="button" onClick={e=>{const file=e.currentTarget.form?.elements.namedItem("file") as HTMLInputElement;file.value="";setPhoto(undefined)}}>Remove</button>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Unit"><input name="unit" required className={inputClass} placeholder="Unit 2A" /></Field>
                <Field label="Urgency"><select name="urgency" defaultValue="medium" className={inputClass}><option value="low">Normal</option><option value="medium">Soon</option><option value="high">Urgent</option></select></Field>
              </div>
              <h2 className="hh-heading">Your contact details</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Your name"><input name="tenantName" required className={inputClass} placeholder="Your name" /></Field>
              <Field label="Phone"><input name="tenantPhone" type="tel" required className={inputClass} placeholder="+15551234567" /></Field>
              </div>
              <Field label="Email"><input name="tenantEmail" type="email" className={inputClass} placeholder="Optional email" /></Field>
              <Field label="Permission to enter"><select name="permissionToEnter" defaultValue="no" className={inputClass}><option value="no">Please contact me first</option><option value="yes">Yes, owner/vendor may enter</option></select></Field>
              <Field label="Preferred times"><input name="preferredTimes" className={inputClass} placeholder="Weekdays after 4pm, Saturday morning, etc." /></Field>
              <details className="border-y border-border py-3"><summary className="min-h-11 cursor-pointer text-sm font-semibold">Allow automatic scheduling for routine repairs</summary><div className="space-y-3 py-3"><AvailabilityFields required={false} /><label className="flex gap-3 text-sm"><input name="autoBookingConsent" type="checkbox" className="h-5 w-5 shrink-0" />I agree that a vendor selected by the owner may automatically book any one of these availability windows. Urgent requests still go directly to the owner.</label><p className="text-xs text-muted-foreground">Leaving this unchecked means the owner must coordinate with you directly. Permission to enter does not authorize unattended scheduling.</p></div></details>
              <input type="hidden" name="website" defaultValue="" />


            </div>

            <Button type="submit" disabled={saving} className="mt-5 w-full">
              {saving ? "Sending..." : message ? "Retry submission" : "Submit request"}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
