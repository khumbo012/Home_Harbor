import React, {useState} from "react";
import { Button, PageHeader } from "./home-harbor-ui";

const contact = import.meta.env.VITE_SUPPORT_EMAIL?.trim();
const privacy = [
  ["What we collect", "Home Harbor stores your account email, profile, rental addresses, unit and rent details, leases, tenant and vendor contacts, tasks, repair history, access instructions, uploaded documents, photos and feedback. Residents can submit availability, contact information and attachments without an account."],
  ["How information is used", "We use these records to authenticate owners, sync portfolios, handle requests and provide support. Supabase processes authentication, files and database records. Vercel hosts the web app. Service providers may process network and device information for security and operations."],
  ["Repair coordination", "Owners can share request links. Anyone with a link can use it until revoked. When repair coordination is enabled, relevant visit and contact details can be shared with assigned vendors and residents. Twilio handles messages and calls; OpenAI may process scheduling replies. Do not send sensitive information by text."],
  ["Your choices", "Optional usage analytics are off by default. If enabled under Settings → Analytics, we store account-linked actions, screen names and record metadata to improve the app. Turn them off at any time on each device. We do not use this data for advertising or cross-app tracking."],
  ["Retention and removal", "We keep account records until you remove them or delete your account. Removing a document listing may leave the file in storage until account deletion. Settings → Delete account removes your login, active records, uploads, feedback and analytics. Backups and operational logs may remain until provider retention periods expire. Previously delivered messages, downloads and copies on other devices cannot be recalled."],
  ["On this device", "Home Harbor stores your session, preferences and pending changes locally. Sync and sign out before sharing a device. Export saves portfolio records, not attached files. Save important files separately."],
  ["Privacy requests", "For help, corrections or deletion questions, use Settings → Feedback or the contact below. Residents can also contact the owner who provided their request link."],
];
const support = [
  ["Can’t sign in?", "Use Forgot password on the sign-in screen. Open the newest reset email in your browser, choose a password, then return to Home Harbor."],
  ["Changes haven’t synced?", "Reconnect and choose Retry save. If another device changed your portfolio, export the draft before reloading the latest copy."],
  ["Need help with a repair?", "Contact your property owner directly for urgent issues. This support channel does not dispatch emergency repairs."],
  ["Delete your account", "Open Settings → Delete account. Save your documents first. Verify your password and confirm permanent removal. Never include a password in a support request."],
  ["Contact support", "Signed in? Use Settings → Feedback. Include the screen, what happened and your device model. Leave out passwords, tenant details and access codes."],
];

export function InformationPage({kind, back, feedback}: {kind:"privacy"|"support"; back?:()=>void; feedback?:()=>void}) {
  const title = kind === "privacy" ? "Privacy policy" : "Help & support";
  return <div className="mx-auto max-w-2xl break-words pb-24 text-foreground">
    {back ? <PageHeader title={title} onBack={back}/> : <header className="px-5 pt-8"><a href="/" className="text-primary">Home Harbor</a><h1 className="mt-4 text-2xl font-semibold">{title}</h1></header>}
    <div className="space-y-6 px-5 pt-4">
      {(kind === "privacy" ? privacy : support).map(([heading,text]) => <section key={heading}>
        <h2 className="font-semibold">{heading}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
      </section>)}
      {contact && <a className="block min-h-11 text-primary underline" href={"mailto:"+contact}>{contact}</a>}
      {feedback && <Button onClick={feedback}>Send feedback</Button>}
      {!back && <a className="block min-h-11 text-primary underline" href={kind === "privacy" ? "/support" : "/privacy"}>{kind === "privacy" ? "Help & support" : "Privacy policy"}</a>}
    </div>
  </div>;
}

export function DeleteAccount({email, cancel, remove}: {email:string; cancel:()=>void; remove:(password:string)=>Promise<void>}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password"));
    setBusy(true);
    setError("");
    form.reset();
    try { await remove(password); }
    catch (e) {
      setError(e instanceof Error ? e.message : "Deletion not confirmed. Please retry.");
      setBusy(false);
    }
  }
  return <main className="mx-auto max-w-md space-y-5 px-6 pb-12 pt-[calc(env(safe-area-inset-top)+32px)]">
    <h1 className="text-2xl font-semibold">Delete account?</h1>
    <p className="break-words">This permanently deletes <strong>{email}</strong>, including properties, tenant records, repair history, documents, feedback and analytics.</p>
    <p>Save any files you need first. Shared links stop working. Already sent messages and downloaded copies cannot be recalled.</p>
    <form className="space-y-4" onSubmit={submit} aria-busy={busy}>
      <label className="block">Current password<input className="mt-2 block min-h-12 w-full rounded-lg border border-border bg-card px-3 text-base" name="password" type="password" autoComplete="current-password" required disabled={busy}/></label>
      <label className="flex min-h-11 items-start gap-3"><input className="mt-1 h-5 w-5 shrink-0" type="checkbox" required disabled={busy}/>I understand this cannot be undone.</label>
      {error && <p role="alert" className="text-[var(--hh-urgent)]">{error}</p>}
      <Button type="submit" disabled={busy} className="w-full" variant="danger">{busy ? "Deleting…" : "Permanently delete account"}</Button>
      <Button disabled={busy} className="w-full" variant="secondary" onClick={cancel}>Cancel</Button>
    </form>
  </main>;
}
