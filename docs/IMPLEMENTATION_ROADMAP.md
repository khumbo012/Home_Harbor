# Implementation roadmap
Proposed engineering days for one experienced full-stack engineer, including focused tests. No calendar commitment. Excludes provider approval, app review, external audit and waiting on decisions. Milestone 1 is the current review. Later work requires owner approval. Use early security, recovery and accessibility checks throughout.

|#|Scope|Depends on|Schema|Backend|Frontend|Tests|Acceptance|Days|Main risk|
|---|---|---|---|---|---|---|---|---|---|
|1|Audit and architecture|Local tree and mockups|Inventory only|Trace authorization|Map designs|Build and local suite|12 documents reviewed and decisions recorded|1–2|Deployment unknown|
|2|Account isolation • Auth and account switching|1|Account mapping and grants|Validate every handler and clear stale sessions|Auth screens and verified recovery|A/B sign-in, recovery and logout|No inherited data or foreign access|4–7|Legacy cache|
|3|Database and files • Normalized foundation|2|Composite keys, events, reservations|Backfill, reconcile, secure storage|Loading and upload states|Dry-run rollback and foreign file tests|Counts match and restore succeeds|7–11|Ambiguous legacy IDs|
|4|Properties and units • Onboarding and portfolio|3|Property, unit, minimal tenancy and usage rows|Atomic create and archive with capacity lock|Shell, Today and Passport summary|Concurrent unit adds and archive|No partial units or lost records|5–8|Legacy unit counts|
|5|Repairs and portal • Scoped intake through manual completion|4|Grants, receipts, visits and event mapping|Rotate, submit once, track and transition|Inbox, journey and public states|Replay, revoked grant and complete lifecycle|One report becomes one history chain without dispatch|9–15|Paused API coupling|
|6|Recurring tasks • Schedules and templates|4|Schedules and occurrence uniqueness|Atomic completion and next due calculation|Task list, editor, detail and completion|DST, late completion and concurrency|One successor and retained prior occurrence|5–9|Calendar ambiguity|
|7|Tenants and leases • Directory and term history|4,5|Occupants, lease versions and decisions|Move-out revocation and explicit renewal|Tenant, lease and decision views|Turnover, overlapping dates and prior access|Prior terms readable only by owner|5–8|Household rules|
|8|Passport and records • Equipment, service and documents|3,5,6,7|Shared links, services, typed attachments|Project history and reconcile files|Passport, history, service and library|Replacement, retry, deletion and sharing|Evidence survives archive and replacement|8–13|Storage consistency|
|9|Contractors and alerts • Contacts and in-app reminders|5–8|Contacts, preferences, alert uniqueness|Deduplicate and schedule by zone|More, directory, alerts and preferences|Quiet hours, denied permission and read status|No duplicate alerts or implicit contact|4–7|Delivery expectations|
|10|Entitlements • Provider lifecycle|3,4,8 and commercial approval|Plan versions, usage and event ledger|Verify events, restore and reconcile usage|Pricing, limit, subscription and cancellation|Delayed events and concurrent quota checks|No unpaid elevation or deletion on expiry|7–12|Provider selection|
|11|Recovery and accessibility • Cross-screen resilience|5–10|Receipt retention and export jobs|Conflict reconciliation and export purge|Retry, settings, keyboard and focus|Offline, session loss, VoiceOver and device|No false success or inaccessible critical action|5–8|Native differences|
|12|Private beta gate • Independent assurance|1–11|Policy and migration drift review|Restore rehearsal and redaction checks|Full smoke and regression pass|All launch checks with evidence|P0 closed and P1 accepted by owner|6–10|Environment drift|

**Remaining estimate** 65–108 engineering days or about 13–22 full-time weeks. Re-estimate after migration rehearsal and billing selection. A limited internal demonstration can follow milestone 5 with synthetic accounts and no outbound integrations.

## Definition of done for every row
Meet the row acceptance condition, record test evidence against linked matrix IDs, review authorization and error states, verify upgrade and rollback paths, update contracts and obtain review. UI work also requires responsive screenshots and native checks. No deployment follows automatically.

## Owner decisions
- Before milestone 2 confirm canonical checkout, isolated staging and credential rotation evidence.
- Before milestone 3 approve household model, time zone, history retention and migration rehearsal.
- Before milestone 5 choose grant expiry, one-time reveal vs secure re-copy, upload limits and tenant verification. Keep automation paused.
- Before milestone 6 approve skipped-occurrence behavior.
- Before milestone 10 approve plans, billing channel, trial or grace rules, metering of photos, existing over-limit accounts and downgrade protections.
