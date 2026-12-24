import React from "react";

export function HarborMark({size = 32}: {size?: number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 48 48" fill="currentColor" className="shrink-0">
    <path d="M23 3h2v3a7 7 0 0 1 6 6h2v2H15v-2h2a7 7 0 0 1 6-6zM17 14h3v7h8v-7h3v7h2v3H15v-3h2zM18 24h12l.5 3-14 7zm-2 14 15-7 2 11h3v2H12v-2h3z"/>
    <path d="M3 8l10 5v1L3 11zm0 16 10-5v-1L3 21zM45 8l-10 5v1l10-3zm0 16-10-5v-1l10 3z"/>
    <path d="M22 44v-5a2 2 0 0 1 4 0v5" fill="var(--background)"/>
  </svg>
}
