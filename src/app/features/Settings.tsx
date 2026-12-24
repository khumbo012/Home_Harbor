import { BarChart3, Lock, MessageSquare, Scale, Trash2 } from "lucide-react";
import React,{ useEffect,useState } from "react";
import { InformationPage } from "../components/account-pages";
import { Group, Row, useHarbor } from "../components/harbor";
import { Button, EmptyState, PageHeader } from "../components/home-harbor-ui";
import { loadAnalyticsSummary, submitFeedback } from "../services";
import type { AnalyticsSummary, AppData, AppProfile, FeedbackItem, Tab } from "../types";
import { formatToday } from "../utils";

import { initials } from "../domain/activity";
import { Field, inputClass } from "./Fields";

export function TermsPage({ onBack }: { onBack: () => void }) {
  const sections = [
    { title: "Your records", body: "Keep independent copies of critical leases, notices, financial records, and legal documents." },
    { title: "No Legal Advice", body: "The app helps organize rental operations, but it does not provide legal, tax, accounting, or compliance advice." },
    { title: "User Responsibility", body: "You are responsible for the accuracy of information you enter and for following local housing, privacy, notice, and document retention laws." },
    { title: "Acceptable Use", body: "Do not upload unlawful content, malware, or data you do not have permission to store. Access is intended for your own portfolio management." },
  ];

  return (
    <div className="pb-24 lg:pb-10">
      <PageHeader title="Terms of use" onBack={onBack} />
      <div className="space-y-3 px-4 pt-4">
        <div className="rounded-[1.35rem] border border-[var(--hh-primary-border)] bg-card/90 p-5">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[1.35rem] bg-[var(--hh-success-bg)]">
            <Scale className="h-5 w-5 text-[var(--hh-success)]" />
          </div>
          <p className="text-lg font-semibold text-foreground">Clear terms for beta use.</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Last updated August 8, 2026. This draft should be reviewed by a qualified attorney before a full public launch.</p>
        </div>
        {sections.map((section) => (
          <section key={section.title} className="rounded-[1.35rem] border border-border bg-card/90 p-4">
            <h2 className="text-sm font-semibold text-foreground">{section.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{section.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function FeedbackScreen({ profile, userId, currentPage, onBack, onTrack }: { profile: AppProfile; userId: string; currentPage: string; onBack: () => void; onTrack: (eventName: string, metadata?: Record<string, unknown>) => void }) {
  const [type, setType] = useState<FeedbackItem["type"]>("bug");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState(profile.email);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      await submitFeedback(userId, { type, message: message.trim(), email: email.trim(), page: currentPage });
      onTrack("feedback_submitted", { type, page: currentPage });
      setMessage("");
      setStatus("Thanks. Your feedback was sent.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Feedback could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pb-24 lg:pb-10">
      <PageHeader title="Feedback" subtitle="Contact Home Harbor" onBack={onBack} />
      <div className="px-4 pt-4">
        <form onSubmit={submit} className="rounded-[1.35rem] border border-border bg-card/90 p-5">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-[1.35rem] bg-[var(--hh-success-bg)]"><MessageSquare className="h-5 w-5 text-[var(--hh-success)]" /></div>
          <p className="text-lg font-semibold text-foreground">Tell us what happened.</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Tell us what happened. Include your email for a reply. Leave out passwords, door codes and tenant details.</p>
          <div className="mt-5 space-y-3">
            <Field label="Type">
              <select value={type} onChange={(event) => setType(event.target.value as FeedbackItem["type"])} className={inputClass}>
                <option value="bug">Bug report</option>
                <option value="idea">Feature idea</option>
                <option value="question">Question</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Message">
              <textarea value={message} onChange={(event) => setMessage(event.target.value)} required rows={5} className={inputClass} placeholder="What should we know?" />
            </Field>
            <Field label="Reply email">
              <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" className={inputClass} placeholder="Optional" />
            </Field>
          </div>
          {status && <p className="mt-3 rounded-xl bg-background px-3 py-2 text-xs font-bold leading-5 text-muted-foreground">{status}</p>}
          <Button type="submit" disabled={busy || message.trim().length < 4} className="mt-4 w-full">
            {busy ? "Sending..." : "Send feedback"}
          </Button>
        </form>
      </div>
    </div>
  );
}

export function AnalyticsScreen({ userId, analyticsEnabled, setAnalyticsEnabled, onBack, onTrack }: { userId: string; analyticsEnabled: boolean; setAnalyticsEnabled: (enabled: boolean) => void; onBack: () => void; onTrack: (eventName: string, metadata?: Record<string, unknown>) => void }) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [status, setStatus] = useState("Loading analytics...");

  useEffect(() => {
    let cancelled = false;
    loadAnalyticsSummary(userId)
      .then((nextSummary) => {
        if (cancelled) return;
        setSummary(nextSummary);
        setStatus("");
      })
      .catch((error) => {
        if (!cancelled) setStatus(error instanceof Error ? error.message : "Analytics could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  function toggleAnalytics() {
    const next = !analyticsEnabled;
    localStorage.setItem("hh-analytics:" + userId, String(next));
    setAnalyticsEnabled(next);
    if (next) onTrack("analytics_enabled");
  }

  return (
    <div className="pb-24 lg:pb-10">
      <PageHeader title="Analytics" subtitle="Usage preferences" onBack={onBack} />
      <div className="space-y-3 px-4 pt-4">
        <div className="rounded-[1.35rem] border border-border bg-card/90 p-5">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[1.35rem] bg-[var(--hh-success-bg)]"><BarChart3 className="h-5 w-5 text-[var(--hh-success)]" /></div>
          <p className="text-lg font-semibold text-foreground">Optional usage analytics.</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">When enabled on this device, Home Harbor records account-linked actions such as opening screens and updating records. Turning this off stops new events.</p>
          <Button onClick={toggleAnalytics} variant={analyticsEnabled ? "primary" : "secondary"} className="mt-4 w-full">
            Analytics {analyticsEnabled ? "on" : "off"}
          </Button>
        </div>
        <div className="rounded-[1.35rem] border border-border bg-card/90 p-4">
          <p className="text-sm font-semibold text-foreground">Recent activity</p>
          {status && <p className="mt-2 text-sm leading-6 text-muted-foreground">{status}</p>}
          {summary && (
            <div className="mt-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-background p-3"><p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Events</p><p className="mt-1 text-xl font-semibold text-foreground">{summary.totalEvents}</p></div>
                <div className="rounded-xl bg-background p-3"><p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Last event</p><p className="mt-1 truncate text-xs font-bold text-foreground">{summary.lastEventAt ? new Date(summary.lastEventAt).toLocaleString() : "None yet"}</p></div>
              </div>
              {summary.topEvents.length === 0 ? <EmptyState icon={BarChart3} title="No analytics yet" subtitle="Events appear as testers use the app." /> : summary.topEvents.map((event) => (
                <div key={event.name} className="flex items-center justify-between rounded-xl bg-background px-3 py-2">
                  <span className="text-xs font-bold text-foreground">{event.name.replace(/_/g, " ")}</span>
                  <span className="text-xs font-semibold text-muted-foreground">{event.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function SettingsScreen({ initial="main", onDeleteAccount, data, profile, userId, activeTab, notificationsEnabled, analyticsEnabled, setAnalyticsEnabled, exportData, onToggleNotifications, onSignOut, onTrack }: { initial?:"main"|"privacy"|"feedback"|"support"|"terms"; onDeleteAccount: () => void; data: AppData; profile: AppProfile; userId: string; activeTab: Tab; notificationsEnabled: boolean; analyticsEnabled: boolean; setAnalyticsEnabled: (enabled: boolean) => void; exportData: () => void; onToggleNotifications: () => void; onSignOut: () => void; onTrack: (eventName: string, metadata?: Record<string, unknown>) => void }) {
  const [view, setView] = useState<"main" | "support" | "privacy" | "terms" | "feedback" | "analytics">(initial);
  const h=useHarbor();
  if (view === "privacy" || view === "support") return <InformationPage kind={view} feedback={() => setView("feedback")} back={() => setView("main")} />;
  if (view === "terms") return <TermsPage onBack={() => setView("main")} />;
  if (view === "feedback") return <FeedbackScreen profile={profile} userId={userId} currentPage={activeTab} onBack={() => setView("main")} onTrack={onTrack} />;
  if (view === "analytics") return <AnalyticsScreen userId={userId} analyticsEnabled={analyticsEnabled} setAnalyticsEnabled={setAnalyticsEnabled} onBack={() => setView("main")} onTrack={onTrack} />;

  return (
    <div className="pb-24 lg:pb-10">
      <PageHeader title="Settings" onBack={()=>h.nav("more")}/>
      <div className="hh-stack">
        <Group><div className="hh-line"><span className="hh-profile">{initials(profile.name)}</span><div><strong>{profile.name}</strong><p className="hh-caption">{profile.email}</p></div></div></Group>
        <Group title="Account">
          <Row title="Edit profile" onClick={()=>h.push("profile")}/>
          <Row title="Subscription & billing" onClick={()=>h.push("billing")}/>
        </Group>
        <Group title="Preferences">
          <Row title="Time zone" end={Intl.DateTimeFormat().resolvedOptions().timeZone}/>
          <Row title="Date format" end={formatToday()}/>
          <Row title="Currency display" end="USD ($)"/>
          <Row title="Notification preferences" onClick={()=>h.push("preferences")}/>
          <Row title="Browser notifications" end={notificationsEnabled?"On":"Off"} onClick={onToggleNotifications}/>
        </Group>
        <Group title="Privacy & security">
          <Row title="Privacy" onClick={()=>setView("privacy")}/>
          <Row title="Analytics" end={analyticsEnabled?"On":"Off"} onClick={()=>setView("analytics")}/>
          <Row title="Export account data" onClick={exportData}/>
          <Row title="Terms of use" onClick={()=>setView("terms")}/>
          <Row title="Feedback" onClick={()=>setView("feedback")}/>
          <Row title="Help & support" onClick={()=>setView("support")}/>
        </Group>
        <h2 className="hh-heading">Account management</h2>
        <button onClick={onSignOut} className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card/90 px-4 py-3 text-xs font-semibold text-muted-foreground shadow-[var(--hh-shadow-sm)] transition-all hover:bg-white active:scale-[0.99]">
          <Lock className="h-4 w-4" />
          Sign out
        </button>
        <button onClick={onDeleteAccount} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 text-sm font-semibold text-[var(--hh-urgent)]"><Trash2 size={16}/>Delete account</button>
        <div className="pb-4 pt-6 text-center"><p className="text-xs font-bold text-muted-foreground">Home Harbor</p><p className="mt-0.5 text-xs text-muted-foreground">Your rentals, organized.</p></div>
      </div>
    </div>
  );
}
