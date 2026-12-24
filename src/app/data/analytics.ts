import type { AnalyticsSummary } from "../types";

import { supabase } from "./client";

export async function recordAnalyticsEvent(userId: string | undefined, eventName: string, metadata: Record<string, unknown> = {}) {
  if (window.location.pathname.startsWith("/repair/")) return;
  if (!supabase || !userId || localStorage.getItem("hh-analytics:" + userId) !== "true") return;

  await supabase.from("analytics_events").insert({
    user_id: userId,
    event_name: eventName,
    metadata,
    path: "/",
  });
}

export async function loadAnalyticsSummary(userId: string): Promise<AnalyticsSummary> {
  if (!supabase) throw new Error("Supabase is not configured.");

  const { data, error } = await supabase
    .from("analytics_events")
    .select("event_name,created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(250);

  if (error) throw error;

  const counts = new Map<string, number>();
  for (const event of data || []) counts.set(event.event_name, (counts.get(event.event_name) || 0) + 1);

  return {
    totalEvents: data?.length || 0,
    lastEventAt: data?.[0]?.created_at || null,
    topEvents: [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  };
}
