import React from "react";


export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="hh-field block min-w-0"><span className="mb-1.5 block text-sm font-semibold">{label}</span>{children}</label>;
}

export const inputClass = "w-full min-h-12 min-w-0 rounded-xl border border-border bg-card px-3.5 py-3 text-base text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-[var(--hh-primary-border)] focus:bg-card focus:ring-2 focus:ring-[var(--hh-primary-soft)]";
