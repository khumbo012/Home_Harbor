// Preview only. Never use these comparisons to authorize a write.
export const plans = [
  { id: "free", name: "Free", count: 1, storageMB: 100, month: "$0", year: "$0", aiLimit: null },
  { id: "plus", name: "Plus", count: 5, storageMB: 2000, month: "$9.99", year: "$99", aiLimit: null },
  { id: "portfolio", name: "Portfolio", count: 20, storageMB: 10000, month: "$19.99", year: "$199", aiLimit: null },
] as const;

export function storageLabel(mb: number) {
  return mb >= 1000 ? mb / 1000 + " GB" : mb + " MB";
}
