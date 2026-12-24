import type { Session } from "@supabase/supabase-js";
import { Home } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./components/home-harbor-ui";
import { RepairPortal } from "./repairs/RepairPortal";
import { RequestStatus } from "./repairs/RequestStatus";
import { supabase } from "./services";

import { getTenantRequestRoute } from "./domain/requestRoute";
import { CloudSetupScreen, Entry } from "./features/Auth";
import { lazy, Suspense } from "react";
import { TenantRequestScreen } from "./features/TenantRequest";

const OwnerWorkspace = lazy(() => import("./features/OwnerWorkspace").then(module => ({ default: module.OwnerWorkspace })));

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [recovering, setRecovering] = useState(() => new URLSearchParams(location.hash.slice(1)).get("type") === "recovery");
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [deleted, setDeleted] = useState(false);
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    let authChanged = false;
    let activeOwner: string | undefined;
    const authTimeout = window.setTimeout(() => { if (mounted) { setAuthLoading(false); setAuthError('Sign-in is taking longer than expected. Check your connection and try again.'); } }, 15000);
    supabase.auth.getSession().then(({ data: authData, error }) => {
      if (!mounted || authChanged) return;
      if (error) throw error;
      if (!authData.session) setRecovering(false);
      activeOwner = authData.session?.user.id;
      setSession(authData.session);
      setAuthError('');
      setAuthLoading(false);
    }).catch(() => { if (mounted && !authChanged) { setAuthLoading(false); setAuthError('Your session could not be restored. Please try again.'); } }).finally(() => window.clearTimeout(authTimeout));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      authChanged = true;
      if (_event === "PASSWORD_RECOVERY") setRecovering(true);
      else if (!nextSession || (activeOwner && activeOwner !== nextSession.user.id)) setRecovering(false);
      activeOwner = nextSession?.user.id;
      window.clearTimeout(authTimeout);
      setAuthError('');
      if (nextSession) setDeleted(false);
      setSession(nextSession);
      setAuthLoading(false);
      if (!nextSession) {
        for (const key of ['keystone-rental-data', 'keystone-user-profile', 'keystone-onboarding-complete', 'keystone-browser-notifications']) {
          try { localStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
        }
      }
    });

    return () => {
      mounted = false;
      window.clearTimeout(authTimeout);
      listener.subscription.unsubscribe();
    };
  }, []);

  const tenantRequestRoute = getTenantRequestRoute();
  const repairRoute = /^\/repair\/([0-9a-f-]{36})\/?$/.exec(window.location.pathname);

  if (repairRoute) return <RepairPortal token={repairRoute[1]} />;

  if (tenantRequestRoute) {
    if (tenantRequestRoute.tracking && tenantRequestRoute.token) return <RequestStatus token={tenantRequestRoute.token}/>;
    return <TenantRequestScreen route={tenantRequestRoute} />;
  }

  if (!supabase) {
    return <CloudSetupScreen />;
  }

  if (deleted && !session) return <main className="mx-auto max-w-sm space-y-4 px-6 pt-24"><h1 className="text-xl font-semibold">Account deleted</h1><p role="status">Your Home Harbor account has been removed.</p><Button onClick={() => location.replace("/")}>Return to sign in</Button></main>;

  if (authError) return <main className="flex min-h-dvh items-center justify-center bg-background p-6"><section className="max-w-sm space-y-4"><h1 className="text-xl font-semibold">Couldn’t restore your session</h1><p role="alert" className="text-sm text-muted-foreground">{authError}</p><Button onClick={() => window.location.reload()}>Try again</Button></section></main>;

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="rounded-[1.35rem] border border-border bg-card/90 p-6 text-center shadow-[var(--hh-shadow-sm)]">
          <Home className="mx-auto mb-3 h-8 w-8 text-[var(--hh-primary)]" />
          <p className="text-sm font-semibold text-foreground">Loading Home Harbor...</p>
          <p className="mt-1 text-xs text-muted-foreground">Checking your account session.</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Entry />;
  }

  // A direct A → B auth event may arrive without SIGNED_OUT. Remount all
  // owner state, including nested sheets and outstanding async callbacks.
  return <Suspense fallback={<p role="status" className="p-6">Loading Home Harbor...</p>}>
    <OwnerWorkspace key={session.user.id} session={session} recovering={recovering}
    setRecovering={setRecovering} setDeleted={setDeleted} />
  </Suspense>;
}
