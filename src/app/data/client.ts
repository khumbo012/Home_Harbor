import { createClient } from "@supabase/supabase-js";


export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export async function cloudFetch(input: RequestInfo | URL, init?: RequestInit) {
  const url = input instanceof Request ? input.url : String(input);
  if (!/^\/(auth\/v1\/|rest\/v1\/user_portfolios$)/.test(new URL(url).pathname)) return fetch(input, init);
  const controller = new AbortController();
  const originalSignal = init?.signal;
  const abort = () => controller.abort();
  if (originalSignal?.aborted) controller.abort();
  originalSignal?.addEventListener("abort", abort, { once: true });
  const timeout = window.setTimeout(abort, 20000);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
    originalSignal?.removeEventListener("abort", abort);
  }
}

export const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim(), {
  global: { fetch: cloudFetch },
}) : null;
