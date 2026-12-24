import { Bell, Building2, Calendar, CheckCircle2, CheckSquare, ChevronRight, Cloud, Plus, Upload, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import { calendarKey } from "../calendar.mjs";
import { HarborMark } from "../components/HarborMark";
import { useHarbor } from "../components/harbor";
import { ActionItemRow, ActivityFeed, Button, SectionHeader, UpcomingItemRow } from "../components/home-harbor-ui";
import { statusLabels } from "../repairs/api";
import { repairRows } from "../repairs/inbox.mjs";
import { repairGroup } from "../repairs/repairPresentation.mjs";
import type { AppData, AppProfile, EditableRecord, ReminderItem, Tab, TenantRequest } from "../types";
import { formatToday } from "../utils";

import { DashboardAction, buildDashboardActions, needsDecision } from "../domain/attention";

export function Dashboard({ ready = true, onEdit, data, profile, reminders, tenantRequests, notificationsEnabled, onNav, onToggleNotifications, onAddProperty, onAddTask, onAddMaintenance, onAddDocument, onOpenProperty, onOpenTenantRequest }: { ready?: boolean; onEdit?: (record:NonNullable<EditableRecord>)=>void; data: AppData; profile: AppProfile; reminders: ReminderItem[]; tenantRequests: TenantRequest[]; notificationsEnabled: boolean; onNav: (tab: Tab) => void; onToggleNotifications: () => void; onAddProperty?: () => void; onAddTask: () => void; onAddMaintenance: () => void; onAddDocument: () => void; onOpenProperty: (id: string) => void; onOpenTenantRequest: (request: TenantRequest) => void }) {
  const h=useHarbor();
  const [showNotifications, setShowNotifications] = useState(false);
  const today = calendarKey();
  const actions = useMemo(() => buildDashboardActions(data, tenantRequests), [data, tenantRequests, today]);

  const finishedRepairs = tenantRequests.filter(request => repairGroup(request) === 'finished').slice(0, 5);
  const [expanded, setExpanded] = useState(false);
  const [quick, setQuick] = useState(false);
  const decisions = actions.filter(needsDecision);
  const ownerActions = expanded ? decisions : decisions.slice(0, 3);
  const upcoming = actions.filter(a => !needsDecision(a) && a.kind !== "maintenance");
  const active = repairRows(data,tenantRequests).filter(r => r.group === "handled");
  const activity = (data.activity || []).slice(0, 5);
  const hour = new Date().getHours();
  const firstName = profile.name?.trim().split(/\s+/)[0];
  const openAction = (priority: DashboardAction) => {
    if(h && priority.record?.kind==="tenant")return h.push("lease",priority.record.item.id);
    if(h && priority.record?.kind==="task")return h.push("task",priority.record.item.id);
    if (priority.kind==="lease") return onNav("tenants");
    if (priority.record && onEdit) return onEdit(priority.record);
    if (priority.requestId) {
      const request = tenantRequests.find((item) => item.id === priority.requestId);
      if (request) onOpenTenantRequest(request);
      return;
    }
    if (priority.propertyId && priority.tab === "properties") onOpenProperty(priority.propertyId);
    else onNav(priority.tab);
  };

  return (
    <div className="mx-auto w-full max-w-5xl pb-24 lg:pb-12">
      <div className="flex items-center justify-between px-4 pt-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">{formatToday()}{h?.sync==="saved"&&<span className="inline-flex items-center gap-1"> · <Cloud size={13}/>Synced</span>}</p>
          <h1 className="mt-1 text-xl font-semibold">Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}{firstName ? ", "+firstName : ""}.</h1>
        </div>
        <button className="grid h-12 w-12 shrink-0 place-items-center text-primary" aria-label="Quick actions" aria-expanded={quick} onClick={()=>h?h.sheet("quick"):setQuick(!quick)}><Plus className="rounded-full bg-primary p-1 text-primary-foreground" size={28}/></button>
        <button onClick={() => h?h.push("alerts"):setShowNotifications((visible) => !visible)} aria-expanded={showNotifications} className="relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-[var(--hh-primary)]/30" aria-label="Notifications">
          <Bell className="h-5 w-5 text-foreground/60" />
          {reminders.length > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-background bg-[var(--hh-urgent)] px-1 text-[10px] font-semibold text-white">{reminders.length > 9 ? "9+" : reminders.length}</span>}
        </button>
      </div>

      {quick && <div className="mx-4 mt-3 grid grid-cols-2 gap-2">
        <Button onClick={onAddMaintenance}>Record repair</Button><Button onClick={onAddTask}>Add task</Button>
        <Button variant="secondary" onClick={onAddProperty}>Add property</Button>
        <Button variant="secondary" onClick={onAddDocument}>Upload file</Button>
      </div>}
      <section className={"hh-brief mx-4 my-5 "+(!decisions.length ? "hh-clear" : "")}>
        {decisions.length ? <>
          <div className="flex items-center gap-2 text-sm"><HarborMark size={22}/>The Attention Brief</div>
          <div className="my-4 flex items-center gap-4"><strong className="text-5xl">{decisions.length}</strong>
            <h2 className="max-w-52 text-xl leading-tight">{decisions.length===1?"item needs":"items need"} your decision today</h2></div>
        </> : <div className="grid justify-items-center gap-2 pb-4"><HarborMark size={42}/>
          <h2 className="text-lg font-semibold">{ready ? "You’re all caught up." : "Checking your portfolio"}</h2>
          <p className="text-sm">{ready ? "Nothing needs your attention right now." : "Waiting for current records."}</p>
          {ready&&<p className="mt-2 w-full border-t border-primary/20 pt-3 text-xs">No pending decisions · No overdue tasks</p>}</div>}
        <button className="min-h-11 text-sm underline-offset-4 hover:underline" onClick={()=>onNav("repairs")}>
          {ready ? active.length+(active.length===1?" repair in progress":" repairs in progress") : "View repairs"} · {upcoming.length} upcoming
        </button>
      </section>

      {showNotifications && (
        <section className="px-4 pb-6">
          <div className="rounded-[1.35rem] border border-border bg-card/80 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Reminders</p>
                <p className="text-xs text-muted-foreground">{notificationsEnabled ? "Browser notifications enabled" : "In-app reminders active"}</p>
              </div>
              <button onClick={onToggleNotifications} className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-[var(--hh-primary)] focus-visible:ring-2 focus-visible:ring-[var(--hh-primary)]/30">
                {notificationsEnabled ? "On" : "Enable"}
              </button>
            </div>
            <div className="space-y-2">
              {reminders.length === 0 ? (
                <p className="rounded-xl bg-background px-3 py-3 text-xs font-bold text-muted-foreground">No urgent reminders right now.</p>
              ) : reminders.map((reminder) => (
                <button key={reminder.id} onClick={() => onNav(reminder.tab)} className="flex w-full items-start gap-3 rounded-xl bg-background px-3 py-3 text-left">
                  <span className={`mt-1 h-2 w-2 flex-shrink-0 rounded-full ${reminder.severity === "high" ? "bg-[var(--hh-urgent)]" : reminder.severity === "medium" ? "bg-[var(--hh-warning)]" : "bg-slate-300"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-foreground">{reminder.title}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{reminder.detail}</span>
                  </span>
                  <ChevronRight className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {ownerActions.length > 0 && <section className="px-4 pb-8">
        <SectionHeader title={`Needs your decision (${decisions.length})`} actionLabel={decisions.length > 3 ? expanded ? "Show less" : `Show all ${decisions.length}` : undefined} onAction={() => setExpanded(!expanded)} />
        <div className="hh-decisions">
          {ownerActions.map((action) => (
            <ActionItemRow
              key={action.id}
              photo={action.kind==="lease"?data.properties.find(p=>p.id===action.propertyId)?.imageUrl:undefined}
              icon={action.icon}
              title={action.title}
              meta={action.meta}
              reason={action.detail}
              tone={action.tone}
              status={action.status}
              actionLabel={action.cta}
              onClick={() => openAction(action)}
            />
          ))}
        </div>
      </section>}

      {!!active.length && <section className="px-4 pb-6">
        <SectionHeader title="Repairs in progress" actionLabel="View all" onAction={()=>onNav("repairs")}/>
        {active.slice(0,4).map(({item,property,source,key})=><button key={key} className="flex min-h-16 w-full items-center gap-3 border-b border-border py-3 text-left" onClick={()=>source==="Tenant" ? onOpenTenantRequest(item) : onEdit?.({kind:"maintenance",item})}>
          <Wrench size={18} className="text-primary"/><span className="min-w-0 flex-1 text-sm font-semibold">{item.title}<span className="block text-xs font-normal text-muted-foreground">{property} · {statusLabels[item.repairStatus] || "In progress"}</span></span><ChevronRight size={16}/></button>)}
      </section>}

      {ready&&!decisions.length&&!upcoming.length&&!!data.properties.length&&<section className="px-4 pb-6">
        <SectionHeader title="Upcoming schedule (0)" actionLabel="View all" onAction={()=>onNav("tasks")}/>
        <button className="hh-line rounded-xl border border-border bg-card" onClick={onAddTask}><Calendar size={20}/>Add a maintenance reminder<ChevronRight className="ml-auto" size={16}/></button>
      </section>}
      {upcoming.length > 0 && <section className="px-4 pb-8">
        <SectionHeader title={`Upcoming ${decisions.length?"activities":"schedule"} (${upcoming.length})`} actionLabel="View all" onAction={()=>onNav("tasks")} />
        <div className="rounded-[1.35rem] border border-border bg-card/60 px-4">
          {upcoming.map((action) => (
            <UpcomingItemRow
              key={action.id}
              title={action.title}
              meta={action.meta}
              date={action.record?.kind==="task"?action.record.item.dueDate:action.record?.kind==="tenant"?action.record.item.leaseEnd:undefined}
              timing={action.reason}
              onClick={() => openAction(action)}
            />
          ))}
        </div>
      </section>}

      {finishedRepairs.length > 0 && <section className="px-4 pb-8">
        <SectionHeader title="Recently completed" />
        {finishedRepairs.map(request => <button key={request.id} onClick={() => onOpenTenantRequest(request)} className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-border py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="min-w-0"><span className="block text-sm font-semibold">{request.title}</span><span className="mt-1 block text-xs text-muted-foreground">{statusLabels[request.repairStatus || ''] || 'Resolved'}</span></span><CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--hh-success)]" /></button>)}
      </section>}

      {ready&&!decisions.length&&!active.length&&!!data.properties.length&&<section className="px-4 pb-6">
        <SectionHeader title="Repairs being handled (0)" actionLabel="View all" onAction={()=>onNav("repairs")}/>
        <button className="hh-line rounded-xl border border-border bg-card" onClick={onAddMaintenance}><Wrench size={20}/>Record a repair<ChevronRight className="ml-auto" size={16}/></button>
      </section>}
      {data.properties.length === 0 ? <section className="px-4 pb-8">
        <h2 className="mb-3 font-semibold">Your first property</h2>
        <Button variant="secondary" className="w-full" onClick={onAddProperty ?? (() => onNav("properties"))}><Building2 size={18}/>Add property</Button>
      </section> : null}

      {(!h||!data.properties.length)&&<section className="px-4 pb-6">
        <SectionHeader title="Quick Capture" eyebrow="When something new comes in" />
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            { label: "Add task", detail: "Renewal, follow-up, inspection", Icon: CheckSquare, action: onAddTask },
            { label: "Log maintenance", detail: "Capture an issue quickly", Icon: Wrench, action: onAddMaintenance },
            { label: "Upload document", detail: "Lease, receipt, notice", Icon: Upload, action: onAddDocument },
          ].map(({ label, detail, Icon, action }) => (
            <button key={label} onClick={action} className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card/55 px-4 py-3 text-left transition-all hover:bg-white active:scale-[0.99]">
              <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-[var(--hh-primary-soft)] text-[var(--hh-primary)]"><Icon className="h-4 w-4" /></span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">{label}</span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">{detail}</span>
              </span>
            </button>
          ))}
        </div>
      </section>}

      {!!activity.length&&<section className="px-4">
        <SectionHeader title="Recent activity" eyebrow="Portfolio history" />
        <div className="rounded-[1.35rem] border border-border bg-card/50 px-4">
          <ActivityFeed activity={activity} onOpen={onNav} />
        </div>
      </section>}
    </div>
  );
}
