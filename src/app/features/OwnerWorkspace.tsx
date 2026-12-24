import { saveRecord } from "../domain/saveRecord";
import type { Session } from "@supabase/supabase-js";
import { Building2, Calendar, CheckCircle2, ChevronRight, Link2, Lock, Plus, Shield, UserPlus, Users, Wrench } from "lucide-react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import React,{ useEffect,useMemo,useState } from "react";
import { calendarKey } from "../calendar.mjs";
import { HarborMark } from "../components/HarborMark";
import { DeleteAccount } from "../components/account-pages";
import { AppShell } from "../components/app-shell";
import { Group, HarborContext, type Harbor, type Route } from "../components/harbor";
import type { Notice } from "../components/home-harbor-ui";
import { Button, SkeletonLoader } from "../components/home-harbor-ui";
import { CompletionForm, Directory, RenewalForm } from "../components/operations-forms";
import { More } from "../components/operations-pages";
import { PanelView, ScreenView } from "../components/screens";
import { accountPortfolio } from "../portfolioBoundary.mjs";
import { portfolioSync } from "../portfolioSync.mjs";
import { RepairInbox } from "../repairs/RepairInbox";
import { repairGroup } from "../repairs/repairPresentation.mjs";
import { finishOccurrence, moveOut, recordDecision } from "../schedules.mjs";
import { deleteOwnAccount, loadCloudPortfolio, loadTenantRequests, openDocumentFile, recordAnalyticsEvent, saveCloudPortfolio, supabase, tenantIntake, updateTenantRequestStatus, uploadDocumentFile } from "../services";
import type { AppData, AppProfile, DocItem, EditableRecord, MaintenanceItem, ModalKind, OnboardingSetup, Property, Tab, TaskItem, Tenant, TenantRequest } from "../types";
import { buildReminders, daysUntil, fileSizeLabel, formatReminderTiming, formatToday, propertyName, uid } from "../utils";

import { withActivity } from "../domain/activity";
import { buildDashboardActions, maintenanceNextAction, needsDecision, tenantRequestNextAction } from "../domain/attention";
import { getTenantRequestRoute } from "../domain/requestRoute";
import { AuthScreen, InstallHint } from "./Auth";
import { Dashboard } from "./Dashboard";
import { Documents } from "./Documents";
import { OnboardingFlow } from "./Onboarding";
import { loadSheet, OperationSheet } from "./OperationSheet";
import { PropertiesList, PropertyDetail } from "./Properties";
import { AppModal } from "./RecordEditor";
import { TenantRequestDrawer } from "./RequestReview";
import { SettingsScreen } from "./Settings";
import { Tasks } from "./Tasks";

export function OwnerWorkspace({ session, recovering, setRecovering, setDeleted }: {
  session: Session;
  recovering: boolean;
  setRecovering: (value: boolean) => void;
  setDeleted: (value: boolean) => void;
}) {
  const notificationKey = "hh-notifications:" + session.user.id;
  const [data, setData] = useState<AppData>(() => accountPortfolio(null, {}).data);
  const [profile, setProfile] = useState<AppProfile>({ name: "", email: "", portfolioName: "" });
  const [onboarded, setOnboarded] = useState(false);
  const sync = React.useRef<ReturnType<typeof portfolioSync> | null>(null);
  const [durable, setDurable] = useState(true);
  const [reload, setReload] = useState(0);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudStatus, setCloudStatus] = useState("Local data");
  const [routes,setRoutes]=useState<Route[]>([]);
  const route=routes.at(-1);
  const [panel,setPanel]=useState<Harbor["panel"]>();
  const [preset,setPreset]=useState<{propertyId?:string;assetId?:string;template?:number}>({});
  const [settingStart,startSettings]=useState<"main"|"privacy"|"feedback"|"support"|"terms">("main");
  const push:Harbor["push"]=(screen,id)=>setRoutes(stack=>[...stack,{screen,id}]);
  const back=()=>setRoutes(stack=>stack.slice(0,-1));
  const [tab, setTab] = useState<Tab>("dashboard");
  const [setupProperty,setSetupProperty] = useState("");
  const [issuedLink,setIssuedLink]=useState("");
  const [sharedLink,setSharedLink]=useState("");
  const [selectedProperty, setSelectedProperty] = useState<string | null>(null);
  const SheetPresence = useReducedMotion() ? React.Fragment : AnimatePresence;
  const [completing,setCompleting] = useState<TaskItem|null>(null);
  const [renewing,setRenewing] = useState<Tenant|null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [editRecord, setEditRecord] = useState<EditableRecord>(null);
  const [savingRecord, setSavingRecord] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => localStorage.getItem(notificationKey) === "true");
  const [analyticsOwner, setAnalyticsOwner] = useState("");
  const analyticsEnabled = !!session && analyticsOwner === session.user.id;
  const setAnalyticsEnabled = (enabled: boolean) => setAnalyticsOwner(enabled ? session?.user.id || "" : "");
  const [deleteOwner, setDeleteOwner] = useState("");
  useEffect(() => {
    const id = session?.user.id;
    setAnalyticsOwner(id && localStorage.getItem("hh-analytics:" + id) === "true" ? id : "");
    setDeleteOwner("");
  }, [session?.user.id]);
  const [lastNotificationKey, setLastNotificationKey] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeId = React.useRef(0);
  const [tenantRequests, setTenantRequests] = useState<TenantRequest[]>([]);
  const [requestsLoaded,setRequestsLoaded] = useState(false);
  const [repairLoadError, setRepairLoadError] = useState(false);
  const [selectedTenantRequest, setSelectedTenantRequest] = useState<TenantRequest | null>(null);

  const [today, setToday] = useState(() => calendarKey());
  useEffect(() => {
    const refresh = () => setToday(calendarKey());
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const badge = useMemo(() => buildDashboardActions(data, tenantRequests).filter(needsDecision).length, [data, tenantRequests, today]);
  const reminders = useMemo(() => {
    const list=buildReminders(data);
    for(const request of tenantRequests.filter(r=>repairGroup(r)==="decision")){
      list.push({id:"requests-"+request.id,title:request.title,detail:request.propertyName||propertyName(data,request.propertyId),severity:request.urgency,tab:"repairs"});
    }
    for(const doc of data.docs){
      const days=daysUntil(doc.expiry);
      if(days!==null && days<=30)list.push({id:"document-"+doc.id+"-"+doc.expiry,title:doc.name,detail:"Document expiration · "+formatReminderTiming(days),severity:"medium",tab:"documents"});
    }
    for(const asset of data.assets||[]){
      const days=daysUntil(asset.warranty);
      if(asset.status==="Active" && days!==null && days<=30)list.push({id:"warranty-"+asset.id+"-"+asset.warranty,title:asset.name,detail:"Warranty · "+formatReminderTiming(days),severity:"medium",tab:"properties"});
    }
    return list.filter(r=>data.preferences?.[r.id.split("-")[0]]!==false);
  },[data,today,tenantRequests]);

  useEffect(() => {
    if (recovering || !session?.user.id || getTenantRequestRoute() || location.pathname.startsWith('/repair/')) return;

    let cancelled = false;
    setCloudLoading(true);
    setCloudReady(false);
    setLoadedUserId(null);
    setCloudError('');
    setCloudStatus("Loading cloud data...");
    const loadTimeout = window.setTimeout(() => {
      if (cancelled) return;
      cancelled = true;
      setCloudLoading(false);
      setCloudError('Your portfolio is taking too long to load. Check your connection and try again.');
    }, 20000);

    let queue: ReturnType<typeof portfolioSync> | undefined;
    Promise.resolve().then(async () => {
      queue = portfolioSync(session.user.id, saveCloudPortfolio, (state: string, stored: boolean) => {
        setCloudStatus(state);
        setDurable(stored);
      });
      if (navigator.onLine) {
        try {
          return await loadCloudPortfolio(session.user.id);
        } catch (error) {
          if (navigator.onLine || !queue.draft) throw error;
        }
      }
      if (!queue.draft) throw new Error("Offline");
      return undefined;
    }).then((portfolio) => {
        if (cancelled) return;
        const loaded = accountPortfolio(portfolio, { name: '', email: session.user.email || '', portfolioName: 'My rental portfolio' });
        loaded.onboarded ||= Object.values(loaded.data).some(items => Array.isArray(items) && items.length > 0);
        sync.current = queue!;
        const snapshot = queue!.start(loaded, portfolio === undefined ? undefined : portfolio?.updated_at ?? null);
        setProfile(snapshot.profile);
        setData(snapshot.data);
        setOnboarded(snapshot.onboarded);
        setTenantRequests([]);
        setSelectedTenantRequest(null);
        setSelectedProperty(null);
        setModal(null);
        setEditRecord(null);
        setCloudReady(true);
        setLoadedUserId(session.user.id);
      })
      .catch((error) => {
        if (cancelled) return;
        setCloudStatus(error instanceof Error ? error.message : "Cloud load failed");
        setCloudError(navigator.onLine ? 'Your portfolio could not be loaded. Your saved data has not been replaced.' : 'You’re offline. Your portfolio will load when you reconnect.');
      })
      .finally(() => {
        window.clearTimeout(loadTimeout);
        if (!cancelled) setCloudLoading(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimeout);
      queue?.stop();
      sync.current = null;
    };
  }, [session?.user.id, reload, recovering]);

  React.useLayoutEffect(() => {
    if (cloudReady && loadedUserId === session?.user.id) sync.current?.change({ profile, data, onboarded });
  }, [session?.user.id, loadedUserId, cloudReady, data, profile, onboarded]);

  useEffect(() => {
    if (!cloudError) return;
    const retry = () => setReload(n => n + 1);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [cloudError]);

  useEffect(() => {
    if (!session?.user.id || loadedUserId !== session.user.id || !cloudReady) return;
    void loadSheet().catch(() => {});

    let cancelled = false;
    let refreshing = false;
    const refreshRequests = () => {
      if (refreshing || cancelled) return;
      refreshing=true;
      return loadTenantRequests(session.user.id)
      .then((requests) => {
        if (!cancelled) {
          setTenantRequests(requests);
          setRequestsLoaded(true);
          setRepairLoadError(false);
          setSelectedTenantRequest(current => current ? requests.find(request => request.id === current.id) || current : null);
        }
      })
      .catch(() => { if (!cancelled) setRepairLoadError(true); })
      .finally(()=>{ refreshing=false; });
    };
    refreshRequests();
    const refreshTimer = window.setInterval(refreshRequests, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(refreshTimer);
    };
  }, [session?.user.id, loadedUserId, cloudReady]);

  useEffect(() => {
    if (!session?.user.id || loadedUserId !== session.user.id || !cloudReady || !notificationsEnabled || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const hour=new Date().getHours();
    if(data.preferences?.quiet && (hour>=22 || hour<7))return;
    const urgent = reminders.filter((reminder) => reminder.severity === "high" && !data.readAlerts?.includes(reminder.id));
    if (urgent.length === 0) return;

    const key = urgent.map((reminder) => reminder.id).join("|");
    if (key === lastNotificationKey) return;

    new Notification("Home Harbor reminders", {
      body: `${urgent.length} urgent ${urgent.length === 1 ? "item needs" : "items need"} your attention.`,
    });
    setLastNotificationKey(key);
  }, [session?.user.id, loadedUserId, cloudReady, notificationsEnabled, reminders, lastNotificationKey]);

  function track(eventName: string, metadata: Record<string, unknown> = {}) {
    if (!analyticsEnabled) return;
    void recordAnalyticsEvent(session?.user.id, eventName, metadata).catch(() => {});
  }

  const noticeTimer = React.useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  function showToast(message: string, tone: "success" | "error" = "success", undo?: () => void) {
    setNotice({ message, tone, undo, id: ++noticeId.current });
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), undo ? 7000 : tone === "error" ? 4200 : 2600);
  }

  useEffect(() => {
    if (session?.user.id && onboarded) track("app_opened", { tab });
  }, [session?.user.id, onboarded]);

  function navigate(next: Tab) {
    setRoutes([]);setPanel(undefined);startSettings("main");
    setTab(next);
    if (next !== "properties") setSelectedProperty(null);
    track("section_opened", { section: next });
  }

  function openPropertyFromDashboard(id: string) {
    setRoutes([]);setPanel(undefined);
    setSelectedProperty(id);
    setTab("properties");
    track("property_opened", { source: "dashboard" });
  }

  function openTenantRequest(request: TenantRequest) {
    setSelectedTenantRequest(request);
    track("tenant_request_opened", { status: request.status, urgency: request.urgency });
  }

  function openAdd(kind: Exclude<ModalKind, null>) {
    setEditRecord(null);
    setModal(kind);
  }

  function openEdit(record: Exclude<EditableRecord, null>) {
    setEditRecord(record);
    setModal(record.kind);
  }

  function closeModal() {
    setPreset({});
    setModal(null);
    setEditRecord(null);
  }

  async function save(kind: Exclude<ModalKind, null>, payload: Record<string, FormDataEntryValue>, editing: EditableRecord) {
    setSavingRecord(true);
    try {
      let uploadedDocPatch: Partial<DocItem> = {};
      if (kind === "document") {
        const file = payload.file instanceof File && payload.file.size > 0 ? payload.file : null;
        if (file) {
          if (!session?.user.id) throw new Error("Sign in before uploading files.");
          const documentId = editing?.kind === "document" ? editing.item.id : uid("d");
          const filePath = await uploadDocumentFile(session.user.id, file, documentId);
          uploadedDocPatch = {
            id: documentId,
            filePath,
            fileName: file.name,
            mimeType: file.type,
            uploadedAt: new Date().toISOString(),
            size: fileSizeLabel(file.size),
          };
        }
      }

      setData(current => saveRecord(current, kind, payload, editing, uploadedDocPatch));
      track(editing ? "record_updated" : "record_created", { kind });
      showToast(editing ? "Changes applied." : "Added to portfolio.");
      closeModal();
    } finally {
      setSavingRecord(false);
    }
  }

  function deleteRecord(kind: Exclude<ModalKind, null>, id: string) {
    const labels = { property: "property", tenant: "tenant", maintenance: "maintenance request", task: "task", document: "document" };
    if(kind==="task" && data.tasks.some(t=>t.id===id && t.completedOn)){
      showToast("Completed service and recurring task history must be retained.", "error");
      return;
    }
    if(kind==="tenant" && data.tenants.find(t=>t.id===id)?.history?.length){
      showToast("This tenant has lease history. Keep the record to preserve prior terms.", "error");
      return;
    }
    if (kind==="property" && (data.tenants.some(t=>t.propertyId===id) || data.formerTenants?.some(t=>t.propertyId===id) || data.assets?.some(a=>a.propertyId===id) || data.docs.some(d=>d.propertyId===id) ||
        data.tasks.some(t=>t.propertyId===id) || data.maintenance.some(m=>m.propertyId===id) ||
        tenantRequests.some(r=>r.propertyId===id) || !requestsLoaded || repairLoadError)) {
      showToast("Cannot delete a property with linked records or unverified repair history.", "error");
      return;
    }
    if (!window.confirm(kind==="document"?"Remove this record? The uploaded file will remain in private storage.":`Delete this ${labels[kind]}? This cannot be undone.`)) return;
    if(kind==="document" && route?.screen==="document")back();

    setData((current) => {
      if (kind === "property") {
        const removed = current.properties.find((property) => property.id === id);
        return withActivity({
          ...current,
          properties: current.properties.filter((property) => property.id !== id),
        }, { title: "Property deleted", detail: removed?.name || "Property removed", outcome: "Property removed from the portfolio", tone: "warning", tab: "properties" });
      }
      if (kind === "tenant") {
        const removed = current.tenants.find((tenant) => tenant.id === id);
        return withActivity({ ...current, tenants: current.tenants.filter((tenant) => tenant.id !== id) }, { title: "Tenant deleted", detail: removed?.name || "Tenant removed", outcome: "Tenant is no longer active in this portfolio", tone: "warning", tab: "properties", propertyId: removed?.propertyId });
      }
      if (kind === "maintenance") {
        const removed = current.maintenance.find((item) => item.id === id);
        return withActivity({ ...current, maintenance: current.maintenance.filter((item) => item.id !== id) }, { title: "Maintenance deleted", detail: removed?.title || "Maintenance request removed", outcome: "Request was removed from open work", tone: "warning", tab: "properties", propertyId: removed?.propertyId });
      }
      if (kind === "task") {
        const removed = current.tasks.find((task) => task.id === id);
        return withActivity({ ...current, tasks: current.tasks.filter((task) => task.id !== id) }, { title: "Task deleted", detail: removed?.title || "Task removed", outcome: "Task is no longer in the work queue", tone: "warning", tab: "tasks", propertyId: removed?.propertyId || undefined });
      }
      const removed = current.docs.find((doc) => doc.id === id);
      return withActivity({ ...current, docs: current.docs.filter((doc) => doc.id !== id) }, { title: "Document deleted", detail: removed?.name || "Document removed", outcome: "Document is no longer listed in files", tone: "warning", tab: "documents", propertyId: removed?.propertyId });
    });
    track("record_deleted", { kind });
    showToast("Deleted.");

    if (kind === "property" && selectedProperty === id) {
      setSelectedProperty(null);
    }
  }

  function updateMaintenance(id: string, status: MaintenanceItem["status"]) {
    setData((current) => {
      const nextItem = current.maintenance.find((item) => item.id === id);
      const updated = nextItem ? { ...nextItem, status } : null;
      return withActivity(
        { ...current, maintenance: current.maintenance.map((item) => item.id === id ? { ...item, status } : item) },
        { title: status === "resolved" ? "Maintenance resolved" : "Maintenance reopened", detail: updated ? `${updated.title} at ${propertyName(current, updated.propertyId)}` : "Maintenance status changed", outcome: updated ? maintenanceNextAction(updated) : "Status updated", tone: status === "resolved" ? "success" : "warning", tab: "properties", propertyId: updated?.propertyId },
      );
    });
    showToast(status === "resolved" ? "Maintenance marked resolved." : "Maintenance reopened.");
  }

  async function changeTenantRequestStatus(request: TenantRequest, status: TenantRequest["status"]) {
    if (!session?.user.id) return;
    try {
      await updateTenantRequestStatus(session.user.id, request.id, status);
      const nextRequest = { ...request, status };
      setTenantRequests((current) => current.map((item) => item.id === request.id ? nextRequest : item));
      setSelectedTenantRequest(nextRequest);
      setData((current) => withActivity(
        current,
        {
          title: status === "resolved" ? "Tenant request resolved" : "Tenant request updated",
          detail: `${request.title} - ${request.propertyName || propertyName(current, request.propertyId)}`,
          outcome: status === "resolved" ? "No longer shown as owner action" : tenantRequestNextAction(nextRequest),
          tone: status === "resolved" ? "success" : "warning",
          tab: "dashboard",
          propertyId: request.propertyId,
        },
      ));
      showToast(status === "resolved" ? "Tenant request resolved." : "Tenant request updated.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not update tenant request.", "error");
    }
  }

  function toggleTask(id: string) {
    const task = data.tasks.find(item => item.id === id);
    if (!task) return;
    if(task.completedOn) return;
    if(task.repeat && task.status==="pending"){setCompleting(task);return;}
    const next = task.status === "pending" ? "done" : "pending";
    changeTaskStatus(id, next);
    showToast(next === "done" ? "Task completed" : "Task reopened", "success", () => {
      changeTaskStatus(id, task.status);
      showToast(next === "done" ? "Task reopened" : "Task completed");
    });
  }

  function changeTaskStatus(id: string, status: TaskItem["status"]) {
    const done = status === "done";
    setData((current) => {
      const task = current.tasks.find((item) => item.id === id);
      if (!task || task.completedOn || task.status === status) return current;
      return withActivity(
        { ...current, tasks: current.tasks.map((item) => item.id === id ? { ...item, status } : item) },
        { title: done ? "Task completed" : "Task reopened", detail: task?.title || "Task status changed", outcome: done ? "No longer shown as open work" : "Back in the work queue", tone: done ? "success" : "warning", tab: "tasks", propertyId: task?.propertyId || undefined },
      );
    });
  }


  function completeOnboarding(setup: OnboardingSetup) {
    setProfile(setup.profile);
    if (setup.mode === "fresh" && setup.property) {
      const property = {...setup.property,id:uid("p"),imageUrl:setup.property.imageUrl?.trim()||""};
      const tenant = setup.tenant;
      const propertyTenantId=uid("t");
      const days = tenant?.leaseEnd ? daysUntil(tenant.leaseEnd) : null;
      const status:Tenant["status"] = days===null || days>45 ? "active" : days<0 ? "expired" : "expiring";
      setData(current=>withActivity({
        ...current,
        properties:[...current.properties,property],
        tenants:tenant ? [...current.tenants,{...tenant,propertyId:property.id,id:propertyTenantId,notes:"",status}] : current.tenants,
      },{title:"Property added",detail:property.name,outcome:tenant?"Tenant added":"Property created",tone:"success",tab:"properties",propertyId:property.id}));
      setSetupProperty(property.id);
      if(tenant) setRoutes([{screen:"activation",id:propertyTenantId}]);
    }
    setOnboarded(true);
    setTab("dashboard");
    setSelectedProperty(null);
    track("onboarding_completed", { mode: setup.mode });
  }


  async function toggleNotifications() {
    if (typeof Notification === "undefined") {
      showToast("Browser notifications are not supported here.", "error");
      return;
    }

    if (notificationsEnabled) {
      localStorage.removeItem(notificationKey);
      setNotificationsEnabled(false);
      track("notifications_disabled");
      showToast("Notifications turned off.");
      return;
    }

    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission === "granted") {
      localStorage.setItem(notificationKey, "true");
      setNotificationsEnabled(true);
      new Notification("Home Harbor reminders enabled", {
        body: "You will be notified when urgent rental items need attention.",
      });
      track("notifications_enabled");
      showToast("Notifications enabled.");
    } else {
      showToast("Notifications were not enabled. You can allow them later in browser settings.", "error");
    }
  }

  async function openDocument(filePath: string) {
    try {
      const doc = data.docs.find((item) => item.filePath === filePath);
      await openDocumentFile(filePath, session.user.id);
      if (doc) {
        setData((current) => withActivity(current, { title: "Document opened", detail: doc.name, outcome: "Signed link opened in a new tab", tone: "success", tab: "documents", propertyId: doc.propertyId }));
      }
      track("document_opened");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Document could not be opened.", "error");
    }
  }

  async function signOut() {
    if (sync.current?.dirty()) {
      showToast("Wait for changes to sync before signing out.", "error");
      return;
    }
    try {
      const result = await supabase?.auth.signOut({ scope: "local" });
      if (result?.error) throw result.error;
    } catch {
      showToast("Could not sign out. Please retry.", "error");
    }
  }

  const [linkFailure,setLinkFailure]=useState("");
  const [linkPending,setLinkPending]=useState(false);
  const managingLink = React.useRef(false);
  async function copyRequestLink(property: Property, revoke = false, tenant?:Tenant, unitAction?:"unit-copy"|"unit-replace"|"unit-revoke",intent?:"preview"|"share") {
    if (managingLink.current) return;
    if (unitAction==="unit-replace" && !window.confirm("Replace this unit’s link? Previous copies will stop working.")) return;
    if (!session?.user.id) return;
    if (!revoke && sync.current?.dirty()) {showToast("Wait for changes to sync before copying a link.", "error");return;}
    if (revoke && !window.confirm("Revoke this link? Existing copies will stop working. Copy a new link to share again.")) return;
    try {
      managingLink.current=true;
      setLinkFailure("");setLinkPending(true);
      const result = await tenantIntake({action: unitAction || (revoke ? "revoke" : "copy"), propertyId: property.id,tenantId:tenant?.id});
      if ((await supabase?.auth.getSession())?.data.session?.user.id !== session.user.id) return;
      if (revoke) {
        if (!result.revoked) throw new Error("Revocation not confirmed.");
        if(tenant?.id===issuedLink){setIssuedLink("");setSharedLink("")}
        if(route)back();
        showToast("Tenant link revoked.");
        return;
      }
      const link = new URL(result.url).href;
      if(tenant&&setupProperty===property.id){
        setIssuedLink(tenant.id);
        if(unitAction==="unit-replace")setSharedLink("");
      }
      if(intent==="preview"){window.open(link,"_blank","noopener,noreferrer");return;}
      if(intent==="share" && navigator.share){await navigator.share({title:"Maintenance request",url:link});if(tenant)setSharedLink(tenant.id);return;}
      if(route?.screen==="activation" && tenant)push("linkReady",tenant.id);
      try {
        await navigator.clipboard.writeText(link);
        showToast("Tenant request link copied.");
      } catch { window.prompt("Copy this private tenant link:", link); }
      track("tenant_request_link_copied");
    } catch (error) {
      if(tenant)setLinkFailure(tenant.id);
      showToast(error instanceof Error ? error.message : "Could not create the tenant request link.", "error");
    } finally { managingLink.current=false;setLinkPending(false); }
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(cloudStatus === "conflict" ? {profile, data, onboarded} : data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "home-harbor-rental-data.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (cloudStatus === "conflict") return;
    setData((current) => withActivity(current, { title: "Portfolio exported", detail: `${data.properties.length} properties, ${data.tenants.length} tenants`, outcome: "A backup JSON file downloaded to this device", tone: "success", tab: "settings" }));
    track("data_exported", { properties: data.properties.length, tenants: data.tenants.length });
    showToast("Export downloaded.");
  }

  function renderContent() {
    const ready = requestsLoaded && !repairLoadError && cloudStatus === "saved";
    if (tab === "repairs") return <RepairInbox data={data} requests={tenantRequests} ready={ready}
      onAdd={()=>openAdd("maintenance")} onReview={openTenantRequest} onEdit={item=>openEdit({kind:"maintenance",item})} onProperties={()=>navigate("properties")}/>;
    if (tab === "tenants") return <Directory data={data}
      leave={tenant=>{
        if(cloudStatus!=="saved" || !navigator.onLine) {
          showToast("Reconnect and sync changes before recording a move-out.","error");
          return;
        }
        if(!window.confirm("Record "+tenant.name+" moving out today? This removes them from occupancy and keeps their history. The unit link stays valid until sync. Property-wide links are separate.")) return;
        setData(current=>{
          const updated=moveOut(current,tenant.id);
          return current===updated ? current : withActivity(updated,{
            title:"Move-out recorded", detail:tenant.name+" · "+tenant.unit, outcome:"Retained in former tenants",
            tone:"success",tab:"tenants",propertyId:tenant.propertyId
          });
        });
      }} back={()=>navigate("more")}
      add={()=>data.properties.length ? openAdd("tenant") : navigate("properties")}
      edit={item=>openEdit({kind:"tenant",item})} renew={setRenewing} passport={openPropertyFromDashboard}/>;
    if (tab === "more") return <More/>;
    if (tab === "dashboard") return <Dashboard ready={ready} onEdit={openEdit} data={data} profile={profile} reminders={reminders} tenantRequests={tenantRequests} notificationsEnabled={notificationsEnabled} onNav={navigate} onToggleNotifications={toggleNotifications} onAddProperty={() => openAdd("property")} onAddTask={() => openAdd("task")} onAddMaintenance={() => openAdd("maintenance")} onAddDocument={() => openAdd("document")} onOpenProperty={openPropertyFromDashboard} onOpenTenantRequest={openTenantRequest} />;
    if (tab === "properties") {
      return selectedProperty ? (
        <PropertyDetail onRenew={setRenewing} onLink={(p,t,action)=>copyRequestLink(p,action==="unit-revoke",t,action)} requests={tenantRequests} onReview={openTenantRequest} onAddTask={()=>openAdd("task")} onTask={item=>openEdit({kind:"task",item})}
          data={data}
          propertyId={selectedProperty}
          onBack={() => setSelectedProperty(null)}
          onAddTenant={() => openAdd("tenant")}
          onAddMaintenance={() => openAdd("maintenance")}
          onAddDocument={() => openAdd("document")}
          onEditProperty={(property) => openEdit({ kind: "property", item: property })}
          onDeleteProperty={(id) => deleteRecord("property", id)}
          onEditTenant={(tenant) => openEdit({ kind: "tenant", item: tenant })}
          onDeleteTenant={(id) => deleteRecord("tenant", id)}
          onEditMaintenance={(item) => openEdit({ kind: "maintenance", item })}
          onDeleteMaintenance={(id) => deleteRecord("maintenance", id)}
          onOpenDocument={openDocument}
          onEditDocument={(doc) => openEdit({ kind: "document", item: doc })}
          onDeleteDocument={(id) => deleteRecord("document", id)}
          updateMaintenance={updateMaintenance}
        />
      ) : (
        <PropertiesList requests={tenantRequests} data={data} onSelect={setSelectedProperty} onAdd={() => openAdd("property")} onEdit={(property) => openEdit({ kind: "property", item: property })} onDelete={(id) => deleteRecord("property", id)} onCopyRequestLink={copyRequestLink} />
      );
    }
    if (tab === "tasks") return <Tasks data={data} onAdd={() => openAdd("task")} onEdit={(task) => openEdit({ kind: "task", item: task })} onDelete={(id) => deleteRecord("task", id)} toggleTask={toggleTask} />;
    if (tab === "documents") return <Documents data={data} onAdd={() => openAdd("document")} onOpen={openDocument} onEdit={(doc) => openEdit({ kind: "document", item: doc })} onDelete={(id) => deleteRecord("document", id)} />;
    return <SettingsScreen key={settingStart} initial={settingStart} onDeleteAccount={() => setDeleteOwner(session.user.id)} data={data} profile={profile} userId={session.user.id} activeTab={tab} notificationsEnabled={notificationsEnabled} analyticsEnabled={analyticsEnabled} setAnalyticsEnabled={setAnalyticsEnabled} exportData={exportData} onToggleNotifications={toggleNotifications} onSignOut={signOut} onTrack={track} />;
  }

  if (recovering) return <AuthScreen key="reset" recovery onFinish={() => {
    setRecovering(false);
    showToast("Password updated.");
  }} />;

  if (deleteOwner === session.user.id) return <DeleteAccount email={session.user.email || ""} cancel={() => setDeleteOwner("")} remove={async password => {
    if (sync.current?.dirty()) throw new Error("Sync pending changes before deleting your account.");
    await deleteOwnAccount(session.user.id, session.user.email || "", password);
    setDeleted(true);
  }} />;

  if (cloudError) return <main className="flex min-h-dvh items-center justify-center bg-background p-6"><section className="max-w-sm space-y-4"><h1 className="text-xl font-semibold">Couldn’t load your portfolio</h1><p role="alert" className="text-sm text-muted-foreground">{cloudError}</p><Button onClick={() => setReload(n => n + 1)}>Try again</Button></section></main>;

  if (cloudLoading || loadedUserId !== session.user.id) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-[1.35rem] border border-border bg-card/90 p-6 text-center shadow-[var(--hh-shadow-sm)]">
          <Shield className="mx-auto mb-3 h-8 w-8 text-[var(--hh-success)]" />
          <p className="text-sm font-semibold text-foreground">Loading your portfolio...</p>
          <p className="mt-1 text-xs text-muted-foreground">{cloudStatus}</p>
          <SkeletonLoader rows={2} />
        </div>
      </div>
    );
  }

  if (!onboarded) {
    return <><OnboardingFlow name={typeof session.user.user_metadata?.full_name==="string"?session.user.user_metadata.full_name:""} email={session.user.email || ""} onComplete={completeOnboarding} /><button className="block min-h-12 w-full text-sm text-[var(--hh-urgent)]" onClick={() => setDeleteOwner(session.user.id)}>Delete account</button></>;
  }

  const harbor:Harbor={
    linkFailure,linkPending,
    data,profile,route,panel,requests:tenantRequests,reminders,push,back,
    sheet:(kind,id)=>setPanel({kind,id}),close:()=>setPanel(undefined),
    update:setData,nav:navigate,property:openPropertyFromDashboard,
    add:(kind,propertyId,assetId,template)=>{
      setPanel(undefined);
      if(!data.properties.length && kind!=="property" && kind!=="task"){
        showToast("Add a property first.","error");openAdd("property");return;
      }
      setPreset({propertyId,assetId,template});openAdd(kind);
    },
    edit:openEdit,review:openTenantRequest,remove:id=>deleteRecord("document",id),open:openDocument,
    complete:toggleTask,renew:setRenewing,
    manage:(tenant,action)=>{
      const property=data.properties.find(p=>p.id===tenant.propertyId);
      if(property)void copyRequestLink(property,action==="unit-revoke",tenant,
        action==="preview"||action==="share"?"unit-copy":action,
        action==="preview"||action==="share"?action:undefined);
    },
    signOut,exportData,notifications:notificationsEnabled,toggleNotifications,saveProfile:setProfile,
    retry:()=>sync.current?.retry(),sync:cloudStatus,
    settings:page=>{navigate("settings");startSettings(page)}
  };
  return (
    <HarborContext.Provider value={harbor}>
    <AppShell
      active={tab}
      pageKey={JSON.stringify([tab,selectedProperty,routes])}
      onChange={navigate}
      badge={badge}
      profile={profile}
      cloudStatus={({ saved: "Cloud synced", saving: "Saving…", pending: "Offline · Changes pending", failed: "Not synced", conflict: "Sync paused", offline: "Offline · Updates paused" } as Record<string,string>)[cloudStatus] || cloudStatus}
      beforeContent={<InstallHint />}
      overlay={
        <SheetPresence>
          {panel&&<OperationSheet key={panel.kind} title={({assetForm:"Equipment",replacement:"Record replacement",quick:"Quick actions",service:"Record service",contractor:"Contractor"})[panel.kind]} close={harbor.close}><PanelView/></OperationSheet>}
          {completing && <OperationSheet key="complete" title="Complete task" close={()=>setCompleting(null)}>
            <CompletionForm task={completing} save={(date,basis,note)=>{
              const tasks=finishOccurrence(data.tasks,completing.id,date,basis,note);
              if(tasks!==data.tasks) setData(current=>current.tasks!==data.tasks ? current : withActivity({...current,tasks},{
                title:"Task completed",detail:completing.title,outcome:"Next due "+tasks.at(-1)?.dueDate,
                tab:"tasks",tone:"success",propertyId:completing.propertyId
              }));
              setCompleting(null);
            }}/>
          </OperationSheet>}
          {renewing && <OperationSheet key="renew" title="Renewal decision" close={()=>setRenewing(null)}>
            <RenewalForm tenant={renewing} save={entry=>{
              const updated=recordDecision(renewing,entry);
              setData(current=>withActivity({...current,tenants:current.tenants.map(t=>t.id===updated.id?updated:t)},{
                title:"Lease decision",detail:renewing.name+" · "+entry.choice,outcome:entry.apply?"Terms applied":"Decision recorded",
                tone:"success",tab:"tenants",propertyId:renewing.propertyId
              }));
              setRenewing(null);
            }}/>
          </OperationSheet>}
          {modal && <AppModal key="editor" preset={preset} kind={modal} data={data} selectedProperty={selectedProperty} editRecord={editRecord} saving={savingRecord} onClose={closeModal} onSave={save} />}
          {selectedTenantRequest && <TenantRequestDrawer key={selectedTenantRequest.id} request={selectedTenantRequest} onClose={() => setSelectedTenantRequest(null)} onStatusChange={changeTenantRequestStatus} />}
        </SheetPresence>
      }
      notice={notice}
    >
      {(!durable || ["failed", "pending", "conflict"].includes(cloudStatus)) && (
        <section role="alert" className="m-4 space-y-2 rounded-lg border border-border bg-card p-4 text-sm">
          {!durable && <p>Local storage unavailable. Keep this screen open until synced.</p>}
          {cloudStatus === "conflict" ? <>
            <p>Another copy changed. Your edits haven’t been uploaded. Export this copy before loading the latest version.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={exportData}>Export draft</Button>
              <Button onClick={() => {
                if (!window.confirm("Discard your unsynced edits and reload the latest portfolio?")) return;
                sync.current?.discard();
                setReload(n => n + 1);
              }}>Reload latest</Button>
            </div>
          </> : cloudStatus === "pending" ? <p>Changes will retry when you reconnect.</p> :
            cloudStatus === "failed" && <><p>Changes haven’t synced.</p><Button onClick={() => sync.current?.retry()}>Retry save</Button></>}
        </section>
      )}
      {["pending","offline","failed"].includes(cloudStatus)&&route?.screen!=="offline"&&<button className="hh-line bg-secondary" onClick={()=>push("offline")}>Changes haven’t synced · View sync status<ChevronRight size={16}/></button>}
      {repairLoadError && <p role="alert" className="mx-4 my-3 rounded-lg border border-border bg-background p-3 text-sm">Repairs couldn’t refresh. Last loaded information may be out of date. Reconnecting automatically.</p>}
      {!route && tab==="dashboard" && setupProperty && data.properties.filter(p=>p.id===setupProperty).map(p=>{
        const resident=data.tenants.find(t=>t.propertyId===p.id);
        const reminder=data.tasks.some(t=>t.propertyId===p.id);
        const issued=!!resident&&issuedLink===resident.id;
        const shared=issued&&sharedLink===resident?.id;
        const steps=Number(cloudStatus==="saved")+Number(!!resident)+Number(reminder)+Number(issued)+Number(shared);
        return <section key={p.id} className="hh-stack">
          <div className="flex items-center justify-between"><span className="hh-caption">{formatToday()} · {cloudStatus==="saved"?"Synced":"Sync pending"}</span><button aria-label="Quick actions" className="grid size-11 place-items-center text-primary" onClick={()=>harbor.sheet("quick")}><Plus/></button></div>
          <h2 className="flex items-center gap-2 text-xl font-semibold"><HarborMark/>Welcome to your harbor, {profile.name.split(" ")[0]}.</h2>
          <button className="hh-line rounded-xl border border-border bg-card" onClick={()=>openPropertyFromDashboard(p.id)}>{p.imageUrl?<img src={p.imageUrl} referrerPolicy="no-referrer" alt="" className="size-16 rounded-lg object-cover"/>:<Building2/>}<span>{p.name}<span className="hh-caption">{p.address} · {p.units} {p.units===1?"unit":"units"}</span></span></button>
          <div className="flex flex-wrap items-center justify-between"><strong>Finish setting up</strong><span className="hh-caption">{steps} of 5 done</span><Button variant="ghost" onClick={()=>setSetupProperty("")}>Dismiss</Button></div>
          <progress aria-label="Setup progress" className="w-full accent-primary" max={5} value={steps}/>
          <div className="hh-group">
            <div className="hh-line">{cloudStatus==="saved"?<CheckCircle2/>:<Building2/>}{cloudStatus==="saved"?"First property added":"Waiting for property sync"}</div>
            <button className="hh-line" onClick={()=>resident?push("tenant",resident.id):harbor.add("tenant",p.id)}><Users/>{resident?resident.name:"Add your first tenant"}</button>
            {resident&&<>
              <button className="hh-line" onClick={()=>push(issued?"link":"activation",resident.id)}>{issued?<CheckCircle2/>:<Lock/>}{issued?"Maintenance link generated":"Activate maintenance requests"}</button>
              <button className="hh-line" onClick={()=>push("link",resident.id)}>{shared?<CheckCircle2/>:<ChevronRight/>}{shared?"Share sheet completed · Delivery unconfirmed":"Share maintenance link with tenant"}</button>
            </>}
            <button className="hh-line" onClick={()=>push("templates",p.id)}><Calendar/>{reminder?"Add another reminder":"Create a maintenance reminder"}</button>
          </div>
          <Group title="Quick actions"><div className="hh-even">
            <Button variant="secondary" onClick={()=>harbor.add("maintenance",p.id)}><Wrench size={17} aria-hidden/>Record a repair</Button>
            <Button variant="secondary" onClick={()=>harbor.add("task",p.id)}><Calendar size={17} aria-hidden/>Add a task</Button>
            <Button variant="secondary" onClick={()=>harbor.add("tenant",p.id)}><UserPlus size={17} aria-hidden/>Add tenant</Button>
            <Button variant="secondary" onClick={()=>resident?push("link",resident.id):openPropertyFromDashboard(p.id)}><Link2 size={17} aria-hidden/>Share repair link</Button>
          </div></Group>
        </section>})}
      {route ? <ScreenView key={route.screen+route.id+routes.length}/> : tab==="dashboard" && data.properties.some(p=>p.id===setupProperty) ? null : renderContent()}
    </AppShell>
    </HarborContext.Provider>
  );
}
