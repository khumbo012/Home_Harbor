# Private beta release decision
**Hold** until evidence below is attached. Checked items apply only to the audited local snapshot.

## Baseline
- [x] Review 49 screens and two branding assets.
- [x] Run local Node test suite, 35 passed.
- [x] Build with Vite. Investigate large chunks before performance signoff.
- [ ] Confirm version-controlled source, approved scope and rollback owner.

## P0 • Engineering and security
- [ ] Verify secret rotation, server pause, worker controls, handler authentication and redacted logs.
- [ ] Compare staging and deployed grants against every table, function and bucket. Pass A/B and anonymous denial tests.
- [ ] Rehearse backup, object restoration, migration reconciliation and rollback.
- [ ] Prove tenancy isolation, rotation, rate limits, receipt replay and safe tracking.
- [ ] Block direct quota bypass, cross-account uploads and unverified file access.
- [ ] Verify archive integrity, account switching, recent-proof export and deletion cleanup.
- [ ] Confirm no repeated writes or false success on lost connections.

## P1 • Product and QA
- [ ] Pass TEST_STRATEGY journeys and record matrix evidence for all in-scope interactions.
- [ ] Approve recurrence, turnover, plan limits, storage, retention and outage behavior.
- [ ] Verify billing sandbox and downgrade preservation before any paid access.
- [ ] Check all target widths, device keyboard, deep links, safe areas, VoiceOver and contrast.
- [ ] Remove illustrative data and verify approved artwork, support, terms and privacy routes.
- [ ] Assign incident contact, review error monitoring and test rollback with outbound operations disabled.

Record release ID, environment, migration revision, evidence location, reviewer and date. Stop rollout on cross-account exposure, data loss, incorrect entitlements or unintended contact. Freeze affected writes and preserve redacted diagnostics. Resume only after reconciliation and review.
