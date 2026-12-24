# Verification strategy
Use an isolated database, private test buckets, two independent owners A and B, two units in A, a former occupant and a current occupant. Disable outbound network effects. Use synthetic fixtures only. Run local Node tests and the production build on every change. Inspect tests/repair-database.mjs and browser harness targets before running them. Never use live dispatch.

|Test layer|Exercise|Pass condition|
|---|---|---|
|Unit|Decision grouping, stage labels, form limits, currency and lease dates|No invented data or implied bookings|
|Database|Fresh schema, migration rerun, backfill, foreign parent, invalid dates, simultaneous writes|Constraints reject invalid writes, counts reconcile and rollback restores known state|
|Authorization|Run SECURITY_MODEL inventory with A, B, anonymous and service roles. Include list, direct ID, update owner, RPC and file paths.|No foreign rows, bytes or side effects. Record policies and results per operation.|
|Public grants|Rotate, revoke, expire, move out, race submission against revocation, throttle and replay|Generic rejection after revocation, one receipt per accepted key, no adjacent information|
|Files|Spoofed content, oversized stream, interrupted finalize, expiry, delete and abandoned reservation|No readable rejected object, duplicate usage or dangling access|
|Subscriptions|Sandbox signed events, invalid signatures, duplicates, out-of-order restore, cancellation, failure and expiry above limit|Provider state wins. Existing records and essential workflows survive.|
|Notifications|Duplicate events, disabled categories, quiet hours through DST, denied push and read-all|One allowed delivery, no task mutation or unwanted push|
|Recovery|Drop response after commit, stale version, offline edit, sign-out, reconnect under B, server failure|No false success, replay duplicate or A data visible to B|
|Accessibility|Playwright at 320px, 393px, landscape and desktop, keyboard-only and reduced motion. Inspect screenshots and focus. Sync iOS build for simulator and device.|No horizontal overflow, trapped fields or obscured action. Check VoiceOver and contrast.|

## Required end-to-end scenarios
1. A creates a two-unit property and assigns tenants. Submit through unit 1 with a photo, lose acknowledgement and retry. Verify one receipt, one owner alert and no unit 2 exposure. Review, log estimate, record a visit, complete, resolve and inspect Passport. Confirm no paid status or dispatch. Rotate link and repeat denial checks.
2. Create a 90-day reminder and complete early under each basis. Race two completions. Assert one completed row and one correctly anchored successor. Repeat Jan 31 through February and March, leap day, long overdue and one-time cases.
3. Share one asset between two units, log service and invoice, replace and archive. Trace original work and document through history. Reject B and unrelated unit links.
4. Run concurrent last-slot unit creates and byte reservations. Confirm only one fits. Expire a paid plan, replay stale purchase, restore, verify all prior data and compare usage to storage.
5. Export A after recent proof. Deny B and expired download. Interrupt deletion after object cleanup, resume and verify account, grants and objects are gone while B is intact.

Keep test run ID, build version, schema revision, matrix ID, role, expected and actual outcome and redacted evidence. Missing evidence stays unverified. The initial 35 passing tests do not cover these full scenarios.
