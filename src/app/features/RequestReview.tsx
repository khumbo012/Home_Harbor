import { useEffect, useState } from "react";
import { Button } from "../components/home-harbor-ui";
import { RepairOwnerPanel } from "../repairs/RepairOwnerPanel";
import { RepairSteps } from "../repairs/RequestStatus";
import { statusLabels } from "../repairs/api";
import { supabase } from "../services";
import type { TenantRequest } from "../types";

import { tenantRequestNextAction } from "../domain/attention";
import { OperationSheet } from "./OperationSheet";

export function TenantAttachment({ request }: { request: TenantRequest }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!url) return;
    const timer = window.setTimeout(() => setUrl(""), 55000);
    return () => window.clearTimeout(timer);
  }, [url]);
  async function prepare() {
    if (!supabase || !request.filePath || busy) return;
    setBusy(true);
    setError(false);
    try {
      const { data, error } = await supabase.storage.from("tenant-request-files")
        .createSignedUrl(request.filePath, 60, { download: true });
      if (error || !data?.signedUrl) throw new Error();
      setUrl(data.signedUrl);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  return <div className="min-w-0 border-t border-border pt-3">
    <p className="break-all text-sm font-semibold">{request.fileName}</p>
    {url ? <a className="inline-flex min-h-11 items-center text-primary" href={url} target="_blank" rel="noopener noreferrer">Download attachment</a>
      : <button type="button" className="min-h-11 text-primary" disabled={busy || !request.filePath} onClick={prepare}>{busy ? "Preparing..." : "Prepare private download"}</button>}
    {(error || !request.filePath) && <p role="alert">Attachment unavailable. Ask the tenant to resend it.</p>}
  </div>;
}

export function TenantRequestDrawer({ request, onClose, onStatusChange }: { request: TenantRequest | null; onClose: () => void; onStatusChange: (request: TenantRequest, status: TenantRequest["status"]) => void }) {
  if (!request) return null;
  const urgent = request.urgency === "high";

  return (
    <OperationSheet title="Repair detail" close={onClose}>
      <section className="break-words">
        <div className="mb-4 sm:pr-12">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Repair detail · Tenant request · {urgent?"Urgent":request.urgency==="medium"?"Soon":"Normal"}</p>
            <h2 className="mt-1 text-xl font-semibold leading-tight text-foreground">{request.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{request.propertyName || "Property"}{request.unit ? ` - ${request.unit}` : ""}</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="hh-brief"><p className="text-xs">Current status</p><p className="mt-1 text-lg font-semibold">{statusLabels[request.repairStatus || ""]||request.status}</p><p className="mt-2 text-sm">{tenantRequestNextAction(request)}</p></div>
          <h3 className="hh-heading">Repair status</h3>
          <RepairSteps status={request.status}/>
          <div className="rounded-2xl border border-border bg-background/60 p-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Tenant report</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{request.description}</p>
          </div>

          <h3 className="hh-heading">Contacts & details</h3><div className="hh-group">
            {[
              ["Tenant", request.tenantName],
              ["Phone", request.tenantPhone],
              ["Email", request.tenantEmail || "Not provided"],
              ["Entry", request.permissionToEnter ? "Permission granted" : "Contact tenant first"],
              ["Preferred times", request.preferredTimes || "Not provided"],
              ["Status", request.status],
            ].map(([label, value]) => (
              <div key={label} className="hh-line justify-between"><span>{label}</span><span className="hh-caption text-right">{value||"Not provided"}</span></div>
            ))}
          </div>

          {request.fileName && <TenantAttachment key={request.id} request={request} />}
        </div>

        <RepairOwnerPanel key={request.id} request={request} />
        {!request.repairStatus && <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {request.status !== "in-progress" && <Button variant="secondary" onClick={() => onStatusChange(request, "in-progress")}>Mark in progress</Button>}
          {request.status !== "resolved" && <Button onClick={() => onStatusChange(request, "resolved")}>Mark resolved</Button>}
          {request.status === "resolved" && <Button variant="secondary" onClick={() => onStatusChange(request, "open")}>Reopen request</Button>}
        </div>}
      </section>
    </OperationSheet>
  );
}
