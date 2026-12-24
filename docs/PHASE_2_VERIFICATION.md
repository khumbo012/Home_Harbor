# Phase 2 • Local implementation and rollout gates

The active client still uses user_portfolios. No live data has been migrated. The new tables are a parallel foundation. Run this plan on a disposable staging copy first. Keep repair automation paused.

## Changes

- App.tsx retains the auth listener outside a workspace keyed by owner UUID. Account changes unmount pending forms, notices, selections and child hooks. Notification preference keys now include the owner. The old global notification opt-in is intentionally ignored.
- services.ts requests a returned row for status changes, uses unique non-overwriting document paths, checks active identity before opening a signed URL and scopes deletion cleanup to the departing account.
- supabase/migrations/202612210001_owner_foundation.sql adds five read-only owner projections for accounts, properties, units, history and file metadata. Trusted service writes are separate. Composite keys enforce property and unit membership. Legacy grants restrict request edits to status and prevent outbox payload reads. The existing job foreign key is replaced transactionally with one including the owner. No report is rewritten.
- supabase/rehearse-owner-import.sql is a rollback-only simulation for empty target tables. It preserves source JSON, rejects duplicate property IDs within an account, holds missing fields and questionable counts for review, and never assigns occupants. Generated labels are provisional. A live importer needs a durable mapping and reconciliation of actual unit labels, documents and leases.

## Reproduce locally

Use Node 24 and PGlite 0.6.3 for the database tests. Both scripts create ephemeral databases and simulate Supabase roles and storage helpers. With PGlite installed separately set PGLITE_MODULE to its absolute dist/index.js path. Use the repository's compatible Node installation for Vite.

~~~sh
node --test tests/*.test.mjs
node tests/owner-database.mjs
node tests/repair-database.mjs
npm run build
~~~

All 36 Node tests, both database scripts and the production build passed locally. Build retains a chunk-size warning. The owner suite loads schema.sql, repair coordination, tenant intake, integration control and account deletion before the migration. It checks failure on a public bucket, two owners, anonymous denial, legacy and new grants, three storage buckets, cross-owner references, duplicate file reservations, blocked deletion with objects present, cleanup and retention of the second owner. Two rehearsal runs each read four synthetic properties, accepted two, held two, generated four units and rolled back.

## Before staging or release

1. Confirm source version and snapshot database plus private objects. Confirm secret rotation and restore into isolation. Compare deployed policies, custom grants, bucket flags and constraint names. Check for orphaned or mismatched job owners. Do not automatically repair mismatches.
2. Run the migration during a maintenance window on staging only. Rehearse import separately with stop-on-error. Require source count = imported + held and expected units = actual units. Resolve every held record before cutover. Keep JSON authoritative until all domains reconcile.
3. Exercise PostgREST embedded repair reads, uploads, authenticated downloads, denial and signed URL expiry with independent staging identities. Confirm no email, SMS or dispatch. PGlite does not emulate the API gateway or object server.
4. Run tests/auth-ui.mjs and tests/compliance-ui.mjs using isolated fixtures. Switch A directly to B with a sheet open, an outstanding request and an unsynced edit. Verify no A data, toast, document, or notification appears for B. Refresh B and then return to A. Test recovery, logout, deletion and session expiry. Local server binding and Chrome launch were blocked in this environment. Native keyboard and device testing remain open.
5. Before commit, rollback any failed SQL transaction. After commit, stop writes and restore the isolated snapshot if grants, queries or counts diverge. Preserve new records before any rollback. Do not drop normalized tables or overwrite live data.

Remaining gaps include browser-local pending snapshots that are owner-keyed but unencrypted, server byte validation for the legacy owner uploader, quota enforcement, actual file reservation finalization, production policy drift and a verified migration of real records. The reservation table alone does not enforce storage capacity. No production approval is implied.
