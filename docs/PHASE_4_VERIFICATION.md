# Phase 4 • Local verification

## Task workflow
Choose Tasks → Add. Pick an optional editable template, assign a property or leave the scope global, and set a due date and cadence. Templates never create a booking. Use the check button on recurring work to enter completion date, notes and the next date basis. Completed occurrences are read-only in Done. One-time tasks retain the existing undo and reopen behavior.

Calendar arithmetic uses date-only values and device-local today. The original schedule advances beyond the completion date and records skipped intervals. Completion-based schedules start from the completion date. Monthly periods retain the intended day across shorter months. Changing a pending due date resets its anchor. A historical completion can produce an already-overdue reminder.

## Tenancy workflow
More → Tenants & leases supports property, status and name or unit filters. Record a decision from the directory or Passport. Future renewals remain proposals until explicitly applied on or after the start date. Applying terms requires a date after the former term and a valid rent. Lease edits also keep prior terms. No notices, agreements, charges or messages are generated.

Record move-out is separate from a decision to end a lease. It records today, removes the resident from active occupancy and retains a read-only Former entry. The scoped intake trigger retires the tenant grant on successful sync. Revoke property-wide grants separately. Add the next occupant as a new tenant.

## Persistence and rollout
The current portfolio JSON remains authoritative. Updates use its existing optimistic revision guard. The local migration 202612210003_portfolio_history.sql adds series and record uniqueness, completed occurrence preservation, ordered decision retention and protection for former tenants. These are integrity checks, not a server-side scheduling service. Rehearse after both prior migrations in isolated staging. Check legacy IDs for duplicates, snapshot the database, test simultaneous owner edits and account deletion, and verify no unsupported older client can overwrite history. Stop rollout and reconcile if a save fails. No live migration was performed.

## Evidence
47 Node tests, 13 static React screen/form renders and both local PostgreSQL suites passed. These include a simulated move-out with a live fixture grant, verification of retirement and rejection of history deletion. Static renders do not exercise layout effects. Playwright Chrome aborted at launch and CoreSimulator was unavailable. Phone, desktop and native interactions still require verification. No real dispatch, messaging or production writes were used.
