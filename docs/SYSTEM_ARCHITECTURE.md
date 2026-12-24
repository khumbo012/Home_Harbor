# System architecture
Proposed evolution of the existing stack. Keep a single Supabase project per environment and a single responsive UI. Use typed repositories and view models following src/app/repairs. Reuse the shell, auth and primitives.

```mermaid
flowchart TD
  UI[Web and Capacitor] --> Auth[Supabase Auth]
  UI --> Read[Owner reads under RLS]
  UI --> Edge[Edge commands]
  Portal[Tenant portal] --> Edge
  Provider[Signed billing events] --> Edge
  Edge --> SQL[Transactional Postgres functions]
  Read --> DB[(Postgres)]
  SQL --> DB
  Edge --> Files[Private Storage]
  DB --> Queue[Outbox]
  Queue --> Alerts[In-app alerts]
```

## Write path
Authenticate, derive account, authorize every reference, validate bytes and business transitions, lock affected rows, compare version, commit record, event and receipt together. Return canonical state and refreshed counters. Outbox retries use unique event and destination. Keep automated repair side effects disabled. Reads use owner views with invoker security. Public handlers explicitly select allowed fields.

## Transition
1. Inventory deployed SQL against base schema, repair migration and auxiliary scripts. Snapshot data and objects and rehearse restore in isolation.
2. Add normalized tables behind per-module flags. Map legacy IDs per owner. Backfill in repeatable batches. Quarantine ambiguous unit or tenancy matches. Compare counts, dates, links and file checksums.
3. Pause writes for final delta per cohort. Switch one authoritative writer per domain, disable legacy bypasses and compare read projections. Keep original data read-only.
4. On divergence freeze affected writes, reconcile post-cutover events before reverting reads. Never restore stale snapshots over new records. Retire old paths only after owner review.

## Failure contract
Expose loading, empty, stale, offline, conflict and confirmed separately. Keep unsaved input in memory only for the active identity. Clear on sign-out. Reauthenticate before resuming, compare versions and reconcile unknown results by receipt. Offer explicit discard confirmation. No new paid service required for the architecture review.
