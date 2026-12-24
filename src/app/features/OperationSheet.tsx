import React from "react";
import type { OperationSheet as Sheet } from "../components/operation-sheet";


export const loadSheet = () => import("../components/operation-sheet");
export const LazySheet = React.lazy(() => loadSheet().then(module => ({default:module.OperationSheet})));

export function OperationSheet(props: React.ComponentProps<typeof Sheet>) {
  return <React.Suspense fallback={<div role="status" className="hh-scrim fixed inset-0 z-50 grid place-items-center"><span className="rounded-xl bg-popover p-4">Opening…</span></div>}>
    <LazySheet {...props} />
  </React.Suspense>;
}
