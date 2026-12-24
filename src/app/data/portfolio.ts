import type { AppData, AppProfile } from "../types";

import { supabase } from "./client";

export async function loadCloudPortfolio(userId: string) {
  if (!supabase) throw new Error("Supabase is not configured.");

  const { data, error } = await supabase
    .from("user_portfolios")
    .select("profile,data,onboarded,updated_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data as { updated_at: string; profile: AppProfile | null; data: AppData | null; onboarded: boolean | null } | null;
}

export async function saveCloudPortfolio(userId: string, snapshot: { profile: AppProfile; data: AppData; onboarded: boolean }, revision: string | null) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const table = supabase.from("user_portfolios");
  const query = revision
    ? table.update(snapshot).eq("user_id", userId).eq("updated_at", revision)
    : table.insert({ ...snapshot, user_id: userId });
  const { data, error } = await query.select("updated_at").maybeSingle();
  if (error?.code === "23505") return null;
  if (error) throw error;
  return data?.updated_at ?? null;
}
