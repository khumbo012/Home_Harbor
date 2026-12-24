import { Capacitor } from "@capacitor/core";
import { CheckCircle2, ChevronLeft, Eye, EyeOff, Upload, X } from "lucide-react";
import React,{ useEffect,useState } from "react";
import { HarborMark } from "../components/HarborMark";
import { Button } from "../components/home-harbor-ui";
import { supabase } from "../services";

import { Field, inputClass } from "./Fields";

export function AuthShell({ back, children, eyebrow, title, subtitle }: { children: React.ReactNode; back?:()=>void; eyebrow: string; title: string; subtitle: string }) {
  return (
    <div className="auth-shell min-h-[100dvh] bg-background lg:grid lg:grid-cols-[0.9fr_1.1fr]">
      <section className="hidden flex-col justify-center gap-6 bg-primary p-12 text-primary-foreground lg:flex">
        <HarborMark size={76}/>
        <p className="text-xl font-semibold">Home Harbor</p>
        <h1 className="text-4xl font-semibold leading-tight">Your rentals.<br/>Under control.</h1>
        <p className="max-w-sm leading-relaxed">Know what needs attention, coordinate repairs and keep a history for every property.</p>
      </section>
      <main className="auth-main flex min-w-0 justify-center">
        <div className="w-full min-w-0 max-w-[440px]">
          {back&&<button aria-label="Back to welcome" type="button" onClick={back} className="mb-5 grid size-11 place-items-center text-primary"><ChevronLeft/></button>}
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <span className="text-primary"><HarborMark size={40}/></span>
            <span className="text-xl font-semibold text-primary">Home Harbor</span>
          </div>
          <div className="min-w-0">
            {eyebrow==="Account recovery"&&<p className="hh-caption">{eyebrow}</p>}
            <h2 className="mt-2 text-2xl font-semibold leading-tight text-foreground">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{subtitle}</p>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

export function CloudSetupScreen() {
  return (
    <AuthShell
      eyebrow="Cloud setup required"
      title="Connect Supabase before public beta signups."
      subtitle="The app is account-gated now. Add your Supabase project URL and anon key, then run the included SQL schema."
    >
      <div className="mt-6 space-y-3">
        <div className="rounded-xl border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">1. Environment</p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--hh-code-bg)] p-3 text-xs leading-5 text-white">{`VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key`}</pre>
        </div>
        <div className="rounded-xl border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">2. Database</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Run <span className="font-semibold text-foreground">supabase/schema.sql</span> in the Supabase SQL editor to create the secured portfolio table.</p>
        </div>
      </div>
    </AuthShell>
  );
}

export function InstallHint() {
  const [dismissed, setDismissed] = useState(() => localStorage.getItem("home-harbor-install-hint-dismissed") === "true");
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in window.navigator && (window.navigator as Navigator & { standalone?: boolean }).standalone);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setShowHint(!Capacitor.isNativePlatform() && isIOS && !isStandalone && !dismissed);
  }, [dismissed]);

  if (!showHint) return null;

  function dismiss() {
    localStorage.setItem("home-harbor-install-hint-dismissed", "true");
    setDismissed(true);
  }

  return (
    <div className="mx-4 mt-3 rounded-[1.35rem] border border-[var(--hh-primary-border)] bg-card/90 p-4 shadow-[var(--hh-shadow-sm)]">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--hh-success-bg)]">
          <Upload className="h-4 w-4 text-[var(--hh-success)]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Install on your iPhone</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">In Safari, tap Share, then Add to Home Screen for an app-like Home Harbor icon.</p>
        </div>
        <button onClick={dismiss} className="-mr-1 -mt-1 rounded-lg p-1.5 text-muted-foreground hover:bg-muted" aria-label="Dismiss install hint">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export const expiredLink = [location.search, location.hash].some(part =>
  new URLSearchParams(part.slice(1)).get("error_code") === "otp_expired"
);

export function AuthScreen({ back, recovery = false, onFinish, signup=false }: { back?:()=>void; signup?:boolean; recovery?: boolean; onFinish?: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup" | "forgot" | "reset">(recovery ? "reset" : expiredLink ? "forgot" : signup?"signup":"signin");
  const [fullName,setFullName]=useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(expiredLink ? "This link has expired. Request a new reset link below." : "");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [failed, setFailed] = useState(expiredLink);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setFailed(false);
    setMessage("");
    try {
      if (mode === "forgot") {
        const site = import.meta.env.VITE_PUBLIC_APP_URL?.trim();
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(),
          site?.startsWith("https://") ? { redirectTo: new URL(site).origin + "/" } : {});
        if (error) throw error;
        setMessage("If an account exists, check your email for a reset link. Open it in your browser, then return here to sign in.");
        return;
      }
      if (mode === "reset") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        onFinish?.();
        return;
      }
      const result = mode === "signin"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password,options:{data:{full_name:fullName.trim()}} });

      if (result.error) throw result.error;
      setMessage(mode === "signin" ? "Signed in. Loading your portfolio..." : "Account created. Check your email if confirmation is enabled.");
    } catch (error) {
      setFailed(true);
      const detail = error instanceof Error ? error.message : '';
      setMessage(/load failed|fetch|network|abort|timeout/i.test(detail)
        ? "We couldn't connect. Check your internet connection and try again. Your details are still here."
        : /invalid login credentials/i.test(detail) ? "Email or password is incorrect. Please try again."
        : detail || "We couldn't sign you in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell back={busy?undefined:back}
      eyebrow={mode === "reset" || mode === "forgot" ? "Account recovery" : mode === "signin" ? "Welcome back" : "Create account"}
      title={mode === "reset" ? "Choose a new password" : mode === "forgot" ? "Reset your password" : mode === "signin" ? "Welcome back" : "Create your account"}
      subtitle={mode === "reset" ? "Use a password you haven’t used here before." : mode === "forgot" ? "Enter the email you use for Home Harbor." : mode==="signup"?"Start organizing your properties and repairs in minutes.":"Sign in to access your properties, repairs, and deadlines."}
    >
      <form onSubmit={submit} className="auth-form mt-6 space-y-4" aria-busy={busy}>
        {mode==="signup" && <Field label="Full name"><input name="fullName" autoComplete="name" className={inputClass} required value={fullName} onChange={e=>setFullName(e.target.value)}/></Field>}
        {mode !== "reset" && <Field label="Email"><input name="email" autoComplete="username" autoCapitalize="none" spellCheck={false} inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} type="email" required className={inputClass} placeholder="you@email.com" /></Field>}
        {mode !== "forgot" && <div>
          <label htmlFor="auth-password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Password</label>
          <div className="relative min-w-0">
            <input id="auth-password" name="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} enterKeyHint="go" value={password} onChange={(event) => setPassword(event.target.value)} type={showPassword ? 'text' : 'password'} required minLength={6} className={`${inputClass} pr-14`} placeholder="At least 6 characters" />
            <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-controls="auth-password" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-1 flex w-12 items-center justify-center text-muted-foreground">{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button>
          </div>
        </div>}
      {mode === "signin" && <button type="button" disabled={busy} className="min-h-11 w-full text-right text-sm font-semibold text-primary" onClick={() => { setPassword(""); setMode("forgot"); setMessage(""); setShowPassword(false); }}>Forgot password?</button>}
        {mode==="signup"&&<ul className="grid gap-1 text-sm text-muted-foreground" aria-live="polite">
          {[[password.length>=6,"At least 6 characters"],[/[a-z]/i.test(password)&&/\d/.test(password),"Letters and numbers (recommended)"]].map(([met,label])=>
            <li key={String(label)} className={"flex items-center gap-2 "+(met?"text-[var(--hh-success)]":"")}>
              {met?<CheckCircle2 size={16} aria-label="Met"/>:<span aria-hidden className="size-4 rounded-full border border-current"/>}{label}
            </li>)}
        </ul>}
        {message && <p role={failed ? 'alert' : 'status'} className={`rounded-lg border px-3 py-3 text-sm leading-5 ${failed ? 'border-[var(--hh-urgent-border)] bg-[var(--hh-urgent-bg)] text-[var(--hh-urgent)]' : 'border-border bg-card text-foreground'}`}>{message}</p>}
        <Button type="submit" disabled={busy} className="min-h-12 w-full rounded-xl shadow-none">
          {busy ? "Please wait..." : mode === "forgot" ? "Send reset link" : mode === "reset" ? "Update password" : mode === "signin" ? "Sign in" : "Create account"}
        </Button>
      </form>

      {mode !== "reset" && <button disabled={busy} onClick={() => { setPassword(""); setMode(mode === "signin" ? "signup" : "signin"); setMessage(''); setFailed(false); setShowPassword(false); }} className="mt-4 min-h-11 w-full text-center text-sm font-semibold text-[var(--hh-primary)] disabled:opacity-50">
        {mode === "signin" ? "Need an account? Sign up" : "Back to sign in"}
      </button>}
      <nav aria-label="Information" className="mt-2 flex flex-wrap justify-center gap-x-6 text-sm text-muted-foreground">
        <a className="py-3 underline" href="/privacy">Privacy policy</a>
        <a className="py-3 underline" href="/support">Help & support</a>
      </nav>
    </AuthShell>
  );
}

export function Entry(){
  const [mode,set]=useState<"welcome"|"signin"|"signup">(expiredLink?"signin":"welcome");
  if(mode!=="welcome")return <AuthScreen back={()=>set("welcome")} signup={mode==="signup"}/>;
  return <main className="hh-welcome bg-background">
    <div className="flex items-center justify-center gap-2 text-xl font-bold text-primary"><span className="hh-symbol"><HarborMark size={30}/></span>Home Harbor</div>
    <div className="hh-welcome-photo" role="img" aria-label="Two-story house with a front porch"/>
    <h1>Your rentals.<br/>Under control.</h1>
    <p className="text-base leading-relaxed text-muted-foreground">Know what needs attention, coordinate repairs, and stay ahead of every important detail.</p>
    <div className="grid gap-3"><Button onClick={()=>set("signup")}>Get Started</Button><Button variant="secondary" onClick={()=>set("signin")}>Sign In</Button><p className="hh-caption">Set up your first property in under 3 minutes.</p></div>
  </main>;
}
