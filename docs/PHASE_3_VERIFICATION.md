# Phase 3 • Local delivery

## Workflows
- Today derives decisions from reports, manual repairs, lease dates and tasks. All clear requires a successful request refresh and saved portfolio.
- Properties supports search, filters, compact view, Passport, contacts, scoped tasks, repair records, activity and files. Linked records block property deletion in the client. Property photos use the existing URL field. The tenant directory is under More.
- Setup collects an owner profile, a property and an optional tenant. The private link is available from the tenant row after sync. Older property-level links remain independently active until revoked.
- Repairs combines the two existing data sources. Counts reflect recorded rows. The private tracking page is read-only and displays only a reference, submission timestamp and report status. No contractor messages are sent by this work.

## Rollout order
1. Retain the Phase 2 staging gates. Snapshot the database, existing grants and storage. Rehearse on an isolated copy with outbound integrations disabled.
2. Coordinate a maintenance window for tenant intake. Apply the Phase 2 foundation and then 202612210002_scoped_intake.sql after the existing tenant-intake.sql. Avoid reapplying the old SQL afterward. The new composite intake key and restricted RPC require the updated tenant-intake Edge Function. Deploy that handler before the new web and iOS clients. No remote changes were made here.
3. Use two staging owners. Copy a unit link, submit once, retry with identical input and check one stored request. A different payload with the same key must fail. Save the separate tracking URL. Verify the report reference cannot serve as a tracking token. Test rotation, revocation, tenant removal, a move to another unit and a property-wide link independently. Run an attachment retry against the real storage API in staging.
4. Stop intake if the handler and database diverge. Restore coordinated versions from the tested snapshot only after preserving intervening requests. Do not revert to a property-only handler while unit grants exist.

## Evidence and limitations
Local production build passed with a chunk-size warning. 38 Node tests, two PGlite database suites and static React renders for eight screens passed. iOS assets synced. Chrome launch and CoreSimulator were unavailable. Browser screenshots, native layout, Deno runtime, gateway, production RLS and live file handling remain unverified.

The active source is still the legacy portfolio. Unit links use its tenant ID, property ID and unit label. Use separate records for new occupants and revoke existing links before reusing or renaming tenant records. Token storage follows the existing service-only raw UUID pattern. Automatic expiry and digest-only storage remain open. Retries share a key for the current page lifetime. Reloading starts a new submission. Ambiguous file failures can leave orphan uploads requiring reconciliation. The Passport shows recent activity from the current portfolio, not a complete historical ledger.
