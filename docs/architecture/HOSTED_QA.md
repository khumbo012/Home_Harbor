# Hosted staging checks

Use the dedicated Home Harbor Staging project only. Each runner needs a different confirmed, disposable account whose email is `qa-<random UUID>@example.invalid`. Record the actual generated Auth UUID separately as id; both the email and exact confirmed Auth ID must match before any application data is exercised. Use a random password and the staging publishable key. Never provide a service-role key. The test checks the project and signed-in identity before modifying the portfolio. The hosted browser and simulator checks delete the account at the end.

## Running the tests

- For a local integration run, set HH_QA_EMAIL, HH_QA_PASSWORD, HH_QA_KEY and HH_QA_ID through the process environment. Run `node tests/hosted-staging.mjs --delete-fixture` with Node 24 after npm ci. Omit the deletion flag only for inspection.
- For release acceptance, pushing release/rc1-recovery-rehearsal or release/rc1-stabilization-20261229 triggers required hosted testing on all three platforms; if manual dispatch is available, use require_hosted=true. Refresh all disposable fixtures before any repeat run. The temporary Actions secrets HH_TEMP_1224_CHROME, HH_TEMP_1224_WEBKIT and HH_TEMP_1224_IOS each hold a JSON object with email, password, key and id fields. Remove them after the run. With require_hosted=true, a missing secret fails that platform's hosted step. The normal non-release run can skip hosted fixtures. Verify the explicit 49-screen and hosted-operation evidence in each platform log; a green job alone is insufficient.
- The web origin is https://home-harbor-rc1-staging-20261229.vercel.app and the simulator origin is capacitor://localhost. The browser loads an in-memory test bundle. The simulator builds a separate temporary app. Never publish the test bundle or upload it as an artifact.
- Verify cleanup in staging after interrupted runs. An account that has already been deleted cannot be reused. Keep provider delivery and repair automation paused.

## What the checks cover

The 49-screen inventory uses synthetic services. Hosted runs drive the React sign-in and onboarding forms, then drive the lifecycle UI and use application commands and repositories. The added assertions verify cloud persistence after empty-property deletion, equipment editing and archiving, pending-task rescheduling and removal, file upload, download destination and exact bytes, replacement, and metadata deletion with intended private object retention. The download handler is intercepted at the anchor navigation boundary; OS-level save dialogs are not tested. The table describes assertions and remaining manual checks. It does not certify release readiness.

| # | Workflow | Hosted coverage and remaining checks |
|---|---|---|
| 1 | Registration and onboarding | Seeded user completes setup. Public signup and email confirmation remain open. |
| 2 | Sign-in and recovery | Password login through the UI. Email recovery remains open. |
| 3 | Property and units | Create a duplex and verify two units in the saved portfolio. |
| 4 | Tenant and lease | Submit a tenant, lease dates and rent. Check association and rent after saving. |
| 5 | Intake link | Issue a unit grant through the application service. Check sharing from the UI separately. |
| 6 | Submission | Submit an attachment twice with one retry key and verify one inbox entry. Public link navigation remains open. |
| 7 | Review and assignment | Read the inbox and update manual status. Automatic assignment stays paused. |
| 8 | Book visit | No hosted booking while coordination is paused. |
| 9 | Complete and confirm | Check manual resolution and tracking. Vendor proof and tenant confirmation remain open. |
| 10 | Property history | Read back property activity. Inspect the history UI separately. |
| 11 | Recurring task | Save a monthly equipment task. |
| 12 | Completion | Check the successor date after January 31. |
| 13 | Equipment | Save and reload an equipment record. |
| 14 | Service | Record service against the asset and task. |
| 15 | Documents | Upload, sign, fetch and remove metadata. The runner removes the private object separately. The UI retains it. |
| 16 | Renewal | Persist a deferred renewal decision. Future application remains open. |
| 17 | Revoke access | Verify the old intake token receives HTTP 404. |
| 18 | Interruption | Simulate offline state and replay the queue. Real device restart and connectivity changes remain open. |
| 19 | Subscription | No enforced billing lifecycle to test. |
| 20 | Sign-out and deletion | Sign out, sign back in, reauthenticate for deletion, verify the empty session and reject another login. |
