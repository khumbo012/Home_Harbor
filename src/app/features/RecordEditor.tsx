import { Close as SheetClose } from "@radix-ui/react-dialog";
import { Camera, FileText } from "lucide-react";
import React,{ useState } from "react";
import { calendarKey, dateInput } from "../calendar.mjs";
import { Button } from "../components/home-harbor-ui";
import { TaskOptions } from "../components/operations-forms";
import type { AppData, DocItem, EditableRecord, MaintenanceItem, ModalKind, Property, TaskItem, Tenant } from "../types";

import { Field, inputClass } from "./Fields";
import { OperationSheet } from "./OperationSheet";

export function AppModal({ preset, kind, data, selectedProperty, editRecord, saving, onClose, onSave }: { preset:{propertyId?:string;assetId?:string;template?:number}; kind: ModalKind; data: AppData; selectedProperty: string | null; editRecord: EditableRecord; saving: boolean; onClose: () => void; onSave: (kind: Exclude<ModalKind, null>, payload: Record<string, FormDataEntryValue>, editRecord: EditableRecord) => Promise<void> }) {
  const [uploadName,selectUpload]=useState("");
  const [saveError,showSaveError]=useState("");
  const camera=React.useRef<HTMLInputElement>(null);
  const fileInput=React.useRef<HTMLInputElement>(null);
  function chooseFile(input:HTMLInputElement){
    const file=input.files?.[0];
    if(!file)return;
    if(input!==fileInput.current && fileInput.current) fileInput.current.files=input.files;
    selectUpload(file.name);
    const name=input.form?.elements.namedItem("name") as HTMLInputElement;
    if(name&&!name.value)name.value=file.name;
  }
  const [chosen,setChosen]=useState((editRecord?.kind!=="property" && editRecord?.item.propertyId) || preset.propertyId || selectedProperty || (kind==="task"?"":data.properties[0]?.id) || "");
  if (!kind) return null;
  const editing = editRecord?.kind === kind;
  const item = editing ? editRecord.item : null;
  const titlePrefix = editing ? "Edit" : "Add";
  const title = kind === "property" ? `${titlePrefix} Property` : kind === "tenant" ? `${titlePrefix} Tenant` : kind === "maintenance" ? `${titlePrefix} Maintenance` : kind === "task" ? (editing?"Edit Task":"New Task") : editing ? "Edit Document" : "Upload Document";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const end = form.elements.namedItem("leaseEnd") as HTMLInputElement | null;
    if (end?.value && end.value < (form.elements.namedItem("leaseStart") as HTMLInputElement).value) {
      end.setCustomValidity("Lease end cannot be before lease start.");
      end.reportValidity();
      end.setCustomValidity("");
      return;
    }
    showSaveError("");
    try {await onSave(kind, Object.fromEntries(new FormData(form)), editRecord)}
    catch(error){showSaveError(error instanceof Error?error.message:"Save failed. Please retry.")}
  }

  return (
    <OperationSheet title={title} close={onClose} busy={saving}>
      <form onSubmit={submit}>
        <h2 className="mb-4 text-xl font-semibold text-foreground sm:pr-12">{title}</h2>

        <div className="space-y-3">
          {kind === "property" && (
            <>
              <Field label="Property name"><input name="name" required defaultValue={(item as Property | null)?.name || ""} className={inputClass} placeholder="Cedar Lane Apartments" /></Field>
              <Field label="Street address"><input name="address" required defaultValue={(item as Property | null)?.address || ""} className={inputClass} placeholder="100 Cedar Lane" /></Field>
              <Field label="City / ZIP"><input name="city" required defaultValue={(item as Property | null)?.city || ""} className={inputClass} placeholder="Oakland, CA 94610" /></Field>
              <Field label="Units"><input name="units" type="number" min="1" defaultValue={(item as Property | null)?.units || 1} required className={inputClass} /></Field>
              <Field label="Property type"><select name="propertyType" defaultValue={(item as Property | null)?.propertyType || ""} className={inputClass}>
                <option value="">Unspecified</option>
                {["Single-family","Townhome","Condo","Multi-unit"].map(type=><option key={type}>{type}</option>)}
              </select></Field>
              <Field label="Image URL"><input name="imageUrl" type="url" defaultValue={(item as Property | null)?.imageUrl || ""} className={inputClass} placeholder="Optional property photo URL" /></Field>
            </>
          )}

          {kind==="document"&&<>
            <div className="hh-even">
              <Button variant="secondary" onClick={()=>fileInput.current?.click()}>{editing?"Replace file":"Select file"}</Button>
              <Button variant="secondary" onClick={()=>camera.current?.click()}><Camera size={16}/>Take photo</Button>
            </div>
            <input hidden aria-label="Attach file" ref={fileInput} type="file" name="file" onChange={e=>chooseFile(e.target)}/>
            <input hidden aria-label="Take a photo" ref={camera} type="file" accept="image/*" capture="environment" onChange={e=>chooseFile(e.target)}/>
            {uploadName&&<div className="hh-group"><div className="hh-line"><FileText/><span role="status" className="min-w-0 flex-1">{uploadName}</span>
              <button aria-label="Remove selected file" type="button" className="size-11" onClick={()=>{if(fileInput.current)fileInput.current.value="";if(camera.current)camera.current.value="";selectUpload("")}}>×</button></div>
              {saving&&<progress aria-label="Uploading" className="w-full"/>}</div>}
          </>}
          {(kind === "tenant" || kind === "maintenance" || kind === "task" || kind === "document") && (
            <Field label="Property">
              <select name="propertyId" value={chosen} onChange={e=>setChosen(e.target.value)} className={inputClass} required={kind !== "task"}>
                {kind === "task" && <option value="">All properties</option>}
                {data.properties.map((property) => <option key={property.id} value={property.id}>{property.name}</option>)}
              </select>
            </Field>
          )}

          {(kind==="maintenance"||kind==="document"||kind==="task") && <details className="hh-group px-3" open={!!preset.assetId||!!(item as TaskItem)?.assetId}><summary>Linked equipment</summary><Field label="Equipment">
            <select key={chosen} name="assetId" aria-label="Linked equipment" className={inputClass} defaultValue={(item as TaskItem)?.assetId||preset.assetId||""}>
              <option value="">None</option>
              {data.assets?.filter(a=>a.propertyId===chosen).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field></details>}
          {kind === "tenant" && (
            <>
              <Field label="Tenant name"><input name="name" required defaultValue={(item as Tenant | null)?.name || ""} className={inputClass} placeholder="Alex Morgan" /></Field>
              <div className="grid grid-cols-2 gap-3"><Field label="Unit"><input name="unit" required defaultValue={(item as Tenant | null)?.unit || ""} className={inputClass} placeholder="Unit 3B" /></Field><Field label="Rent"><input name="rent" type="number" min="0" step="0.01" defaultValue={(item as Tenant | null)?.rent ?? ""} className={inputClass} placeholder="2100" /></Field></div>
              <div className="grid grid-cols-2 gap-3"><Field label="Phone"><input name="phone" defaultValue={(item as Tenant | null)?.phone || ""} className={inputClass} placeholder="(510) 555-0100" /></Field><Field label="Email"><input name="email" type="email" defaultValue={(item as Tenant | null)?.email || ""} className={inputClass} placeholder="tenant@email.com" /></Field></div>
              <div className="grid grid-cols-2 gap-3"><Field label="Lease start"><input name="leaseStart" type="date" defaultValue={dateInput((item as Tenant | null)?.leaseStart)} className={inputClass} /></Field><Field label="Lease end"><input name="leaseEnd" type="date" defaultValue={dateInput((item as Tenant | null)?.leaseEnd)} className={inputClass} /></Field></div>
              <Field label="Status"><select name="status" defaultValue={(item as Tenant | null)?.status || "active"} className={inputClass}><option value="active">Active</option><option value="expiring">Expiring</option><option value="expired">Expired</option></select></Field>
              <Field label="Notes"><textarea name="notes" rows={3} defaultValue={(item as Tenant | null)?.notes || ""} className={inputClass} placeholder="Preferences, reminders, lease notes" /></Field>
            </>
          )}

          {kind === "maintenance" && (
            <>
              <Field label="Title"><input name="title" required defaultValue={(item as MaintenanceItem | null)?.title || ""} className={inputClass} placeholder="Garbage disposal jammed" /></Field>
              <Field label="Description"><textarea name="description" rows={3} required defaultValue={(item as MaintenanceItem | null)?.description || ""} className={inputClass} placeholder="What happened and what needs to be done?" /></Field>
              <div className="grid grid-cols-2 gap-3"><Field label="Unit"><input name="unit" defaultValue={(item as MaintenanceItem | null)?.unit || ""} className={inputClass} placeholder="Unit A" /></Field><Field label="Tenant"><input name="tenantName" defaultValue={(item as MaintenanceItem | null)?.tenantName || ""} className={inputClass} placeholder="Tenant name" /></Field></div>
              <div className="grid grid-cols-2 gap-3"><Field label="Priority"><select name="priority" defaultValue={(item as MaintenanceItem | null)?.priority || "medium"} className={inputClass}><option value="medium">Medium</option><option value="high">High</option><option value="low">Low</option></select></Field><Field label="Status"><select name="status" defaultValue={(item as MaintenanceItem | null)?.status || "open"} className={inputClass}><option value="open">Open</option><option value="in-progress">In progress</option><option value="resolved">Resolved</option></select></Field></div>
              <div className="grid grid-cols-2 gap-3"><Field label="Date"><input name="date" required defaultValue={(item as MaintenanceItem | null)?.date || ""} className={inputClass} placeholder="Date" /></Field><Field label="Vendor"><datalist id="repair-vendors">{data.contractors?.map(c=><option key={c.id} value={c.name}/>)}</datalist><input list="repair-vendors" name="vendor" defaultValue={(item as MaintenanceItem | null)?.vendor || ""} className={inputClass} placeholder="Optional" /></Field></div>
            </>
          )}

          {kind === "task" && (
            <>
              <TaskOptions template={preset.template} task={item as TaskItem | undefined}/>
              <Field label="Due date"><input name="dueDate" type="date" required defaultValue={dateInput((item as TaskItem | null)?.dueDate)} className={inputClass} /></Field>
              {editing && <p className="text-sm text-muted-foreground">Use the check button in Tasks to complete this reminder.</p>}
            </>
          )}

          {kind === "document" && (
            <>
              <Field label="Document name"><input name="name" required defaultValue={(item as DocItem | null)?.name || ""} className={inputClass} placeholder="Lease Agreement - Alex Morgan" /></Field>
              <div className="grid grid-cols-2 gap-3"><Field label="Type"><select name="type" defaultValue={(item as DocItem | null)?.type || "lease"} className={inputClass}><option value="lease">Lease</option><option value="inspection">Inspection</option><option value="warranty">Warranty</option><option value="invoice">Invoice</option><option value="manual">Manual</option><option value="receipt">Receipt</option><option value="application">Application</option><option value="other">Other</option></select></Field><Field label="Size"><input name="size" defaultValue={(item as DocItem | null)?.size || ""} className={inputClass} placeholder="320 KB" /></Field></div>
              <details className="hh-group space-y-3 px-3 pb-3"><summary>More details</summary>
              <div className="grid grid-cols-2 gap-3"><Field label="Tenant"><input name="tenantName" defaultValue={(item as DocItem | null)?.tenantName || ""} className={inputClass} placeholder="Optional" /></Field><Field label="Date"><input name="date" required defaultValue={(item as DocItem | null)?.date || calendarKey()} className={inputClass} placeholder="Date" /></Field></div>
              <Field label="Unit"><input name="unit" className={inputClass} defaultValue={(item as DocItem)?.unit}/></Field>
              <Field label="Linked repair"><select key={chosen} name="repairId" className={inputClass} defaultValue={(item as DocItem)?.repairId}>
                <option value="">None</option>{data.maintenance.filter(m=>m.propertyId===chosen).map(m=><option key={m.id} value={m.id}>{m.title}</option>)}
              </select></Field>
              <Field label="Expiration date"><input name="expiry" type="date" className={inputClass} defaultValue={(item as DocItem)?.expiry}/></Field>
              <Field label="Recorded amount"><input name="amount" type="number" min="0" step=".01" className={inputClass} defaultValue={(item as DocItem)?.amount}/></Field>
              <Field label="Notes"><textarea name="notes" className={inputClass} defaultValue={(item as DocItem)?.notes}/></Field>
              </details>
              {editing && (item as DocItem | null)?.fileName && <p className="rounded-xl bg-background px-3 py-2 text-xs font-bold text-muted-foreground">Current file: {(item as DocItem).fileName}</p>}
            </>
          )}
        </div>

        {saveError&&<p className="mt-4 rounded-xl bg-[var(--hh-urgent-bg)] p-3 text-sm text-[var(--hh-urgent)]" role="alert">{saveError}</p>}
        <div className="mt-5 flex gap-2">
          <SheetClose disabled={saving} className="min-h-12 flex-1 rounded-xl bg-muted font-semibold text-primary">Cancel</SheetClose>
          <Button type="submit" disabled={saving} className="flex-1">{saving ? "Saving..." : saveError ? "Retry" : editing ? "Save changes" : kind==="task"?"Save task":kind==="document"?"Save document":title}</Button>
        </div>
      </form>
    </OperationSheet>
  );
}
