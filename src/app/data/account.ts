import { createClient } from "@supabase/supabase-js";

import { SUPABASE_ANON_KEY, SUPABASE_URL, cloudFetch, supabase } from "./client";

export async function deleteOwnAccount(id: string, email: string, password: string) {
  if (!supabase || !SUPABASE_URL || !SUPABASE_ANON_KEY || !navigator.onLine)
    throw new Error("Connect to the internet before deleting your account.");

  // Reauthenticate without replacing the active session or storing another refresh token.
  const proof = createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "hh-delete" },
    global: { fetch: cloudFetch },
  });
  const login = await proof.auth.signInWithPassword({email, password});
  if (login.error || !login.data.session || login.data.user?.id !== id)
    throw new Error("Couldn’t verify your password. Check your connection and password, then retry.");
  try {
    const {data, error} = await proof.functions.invoke("delete-account", {
      headers: { Authorization: "Bearer " + login.data.session.access_token, "x-confirm-deletion": id },
      body: {},
    });
    if (error || data?.deleted !== true)
      throw new Error("Deletion wasn’t confirmed. Some files may already be removed. Check your account and retry or contact support.");
  } finally {
    await proof.auth.signOut({scope:"local"}).catch(() => {});
  }
  // A different account may have signed in while the deletion was running.
  const removeLocal = (key: string) => {
    try { localStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
  };
  for (const prefix of ["hh-pending:", "hh-notifications:", "hh-analytics:"]) {
    removeLocal(prefix + id);
  }
  if ((await supabase.auth.getSession()).data.session?.user.id !== id) return;
  const { error: signOutError } = await supabase.auth.signOut({scope:"local"});
  if (signOutError) {
    // A deleted user may no longer be able to call the logout endpoint.
    // Clear only that user's stored credential and restart the client.
    const key = "sb-" + new URL(SUPABASE_URL).hostname.split(".")[0] + "-auth-token";
    let stored: string | null = null;
    try { stored = localStorage.getItem(key); } catch { /* Memory-only session. */ }
    if (!stored && (await supabase.auth.getSession()).data.session?.user.id === id) {
      // When persistent storage is unavailable the SDK keeps the session in memory.
      window.location.replace("/");
    } else if (stored && JSON.parse(stored)?.user?.id === id) {
      localStorage.removeItem(key);
      localStorage.removeItem(key + "-code-verifier");
      window.location.replace("/");
    }
  }
  for (const key of [
    "keystone-rental-data", "keystone-user-profile", "keystone-onboarding-complete", "keystone-browser-notifications",
    "home-harbor-analytics-enabled"]) removeLocal(key);
}
