import type { ActivityItem, AppData } from "../types";
import { uid } from "../utils";


export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || "U") + (parts[1]?.[0] || "");
}

export function activityTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Just now";
  const minutes = Math.max(Math.round((Date.now() - date.getTime()) / 60000), 0);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

export function withActivity(data: AppData, activity: Omit<ActivityItem, "id" | "at">): AppData {
  return {
    ...data,
    activity: [
      { id: uid("a"), at: new Date().toISOString(), ...activity },
      ...(data.activity || []),
    ].slice(0, 80),
  };
}
