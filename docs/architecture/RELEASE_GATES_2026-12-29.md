# RC1 release-gate evidence — 2026-12-29 Louisville

Source: GitHub RC1 commit `548520afda88cf7a99e8a0ebc24e3e211e00478e`, workflow run [52667615518](https://github.com/khumbo012/Home_Harbor/actions/runs/52667615518). This is acceptance evidence, not production approval. No customer data or secrets included.

## Current gates

- GitHub clean verification passed 69/69 tests (separate verify run 52667615533).
- Chrome 162990861128 and WebKit 162990860634 completed success: read every explicit screen PASS at four viewport sizes plus every hosted operation label and the isolated browser journeys. Each has 196 screen assertions; synthetic component checks are not full end-to-end tests. A staging metadata query confirmed both browser fixture accounts and their portfolios were removed; temporary browser secrets removed.
- iOS 162990861053 completed success: 49/49 explicit native screen PASS results, required hosted operation labels, account removal after restart, Hosted PASS and explicit QA validator confirmation. Independently verified zero remaining QA accounts, portfolio rows and storage objects across all three platforms; all temporary Actions secrets removed.
- Staging-only static build from RC1 passed release environment guard, exact app route files and asset check. Compiled site is isolated to staging Supabase and prospective staging host, not production. Vercel CLI DNS restricted; dashboard branch import unavailable; canonical repo import requested creation of a new repository rather than selecting RC1. Dashboard upload blocked by browser file URL access. No preview deployment yet.
- Staging `tenant-intake` and `delete-account` ACTIVE source bundles: all files match RC1 except `_shared/repair-server.ts` staging hardcodes localhost:5180 instead of reading PUBLIC_APP_URL. After a staging preview URL is verified, configure staging PUBLIC_APP_URL and redeploy exact RC1 bundles on staging only; validate health, auth deny, and real intake link/track navigation using synthetic fixtures. Do not modify production endpoints.
- Separate follow-up branch contains expanded synthetic encrypted recovery test. It verifies real-schema snapshot, separate synthetic binary object backup, checksums, AES-GCM integrity, two-owner separation and storage-before-account-delete. Full follow-up local verify passed 69/69 tests, both database suites, render and build. It is not live Supabase managed backup or recovery RPO/RTO evidence. Not pushed so the exact successful candidate remains stable.

## 49-screen evidence (per viewport; Chrome/WebKit)
| ID | Screen | Chrome 4 viewports | WebKit 4 viewports | Fresh iOS 1 simulator |
|---:|---|---:|---:|---|
| 1 | Billing | 4/4 | 4/4 | 1/1 |
| 2 | Cancellation | 4/4 | 4/4 | 1/1 |
| 3 | Pricing | 4/4 | 4/4 | 1/1 |
| 4 | Unit limit | 4/4 | 4/4 | 1/1 |
| 5 | All clear | 4/4 | 4/4 | 1/1 |
| 6 | Today | 4/4 | 4/4 | 1/1 |
| 7 | Activate link | 4/4 | 4/4 | 1/1 |
| 8 | Add property | 4/4 | 4/4 | 1/1 |
| 9 | Add tenant | 4/4 | 4/4 | 1/1 |
| 10 | Create account | 4/4 | 4/4 | 1/1 |
| 11 | First dashboard | 4/4 | 4/4 | 1/1 |
| 12 | Link ready | 4/4 | 4/4 | 1/1 |
| 13 | Sign in | 4/4 | 4/4 | 1/1 |
| 14 | Welcome | 4/4 | 4/4 | 1/1 |
| 15 | Complete task | 4/4 | 4/4 | 1/1 |
| 16 | Contractors | 4/4 | 4/4 | 1/1 |
| 17 | Manage link | 4/4 | 4/4 | 1/1 |
| 18 | More | 4/4 | 4/4 | 1/1 |
| 19 | Notifications | 4/4 | 4/4 | 1/1 |
| 20 | Preferences | 4/4 | 4/4 | 1/1 |
| 21 | Quick actions | 4/4 | 4/4 | 1/1 |
| 22 | Settings | 4/4 | 4/4 | 1/1 |
| 23 | Passport | 4/4 | 4/4 | 1/1 |
| 24 | Portfolio | 4/4 | 4/4 | 1/1 |
| 25 | Add equipment | 4/4 | 4/4 | 1/1 |
| 26 | Equipment detail | 4/4 | 4/4 | 1/1 |
| 27 | Equipment | 4/4 | 4/4 | 1/1 |
| 28 | History | 4/4 | 4/4 | 1/1 |
| 29 | Invoice | 4/4 | 4/4 | 1/1 |
| 30 | Library | 4/4 | 4/4 | 1/1 |
| 31 | Record service | 4/4 | 4/4 | 1/1 |
| 32 | Upload | 4/4 | 4/4 | 1/1 |
| 33 | Empty repairs | 4/4 | 4/4 | 1/1 |
| 34 | Link unavailable | 4/4 | 4/4 | 1/1 |
| 35 | Offline | 4/4 | 4/4 | 1/1 |
| 36 | Submission failed | 4/4 | 4/4 | 1/1 |
| 37 | Inbox | 4/4 | 4/4 | 1/1 |
| 38 | Journey | 4/4 | 4/4 | 1/1 |
| 39 | New task | 4/4 | 4/4 | 1/1 |
| 40 | Task detail | 4/4 | 4/4 | 1/1 |
| 41 | Tasks | 4/4 | 4/4 | 1/1 |
| 42 | Templates | 4/4 | 4/4 | 1/1 |
| 43 | Confirmation | 4/4 | 4/4 | 1/1 |
| 44 | Request | 4/4 | 4/4 | 1/1 |
| 45 | Tracking | 4/4 | 4/4 | 1/1 |
| 46 | Directory | 4/4 | 4/4 | 1/1 |
| 47 | Lease | 4/4 | 4/4 | 1/1 |
| 48 | Renewal | 4/4 | 4/4 | 1/1 |
| 49 | Tenant | 4/4 | 4/4 | 1/1 |

## 20-workflow traceability

| # | Workflow | Chrome & WebKit hosted evidence | Unclosed end-to-end scope |
|---:|---|---|---|
| 1 | Registration and onboarding | Seeded confirmed account; UI onboarding and portfolio read-back | Real signup/confirmation with controlled test inbox |
| 2 | Login and recovery | UI password login, sign-in/out | Real recovery email and reset on controlled inbox |
| 3 | Properties and units | UI duplex setup; property saved and read back | Full edit/delete, unit-specific details and errors |
| 4 | Tenant and lease | Initial UI tenant; service save and read-back | Complete edit/turnover/lease boundary journeys |
| 5 | Intake link | Unit grant issued | Copy/share UI; actual preview link target |
| 6 | Tenant request | Attachment upload, retry idempotency, owner inbox | Actual preview public form and tracking navigation |
| 7 | Review/assignment | Owner inbox and manual status | Coordinated assignment remains paused; verify safe disabled scope |
| 8 | Appointment | Not hosted; engine and synthetic interactions | Coordinated booking paused; requires sandbox provider path if in release scope |
| 9 | Completion and confirmation | Manual repair resolution and tracking | Vendor proof and real tenant confirmation not hosted |
| 10 | Property history | Activity persisted/read back | Full history UI filters and navigation with live data |
| 11 | Recurring task | Equipment task persisted | Real UI create/edit/reminder boundary |
| 12 | Complete and advance | Task completion/successor date | Full UI real-data completion and undo/reconnect |
| 13 | Equipment | Equipment persisted/read back | Full UI edit/archive and history lifecycle |
| 14 | Service | Service, task and successor | Full UI file/history application with persistent state |
| 15 | Document lifecycle | Private object upload, signed read, record removal; runner separate binary cleanup | Live UI remove/retain semantics and recovery/retention |
| 16 | Lease decision | Deferred renewal decision and activity | Real UI applied renewal, future application and confirmation |
| 17 | Revoke access | Old grant receives 404 | UI revoke plus repeat navigation on approved preview |
| 18 | Network recovery | Simulated offline queue and replay | Real device restart / network transition |
| 19 | Subscription | Disabled/provisional; no hosted paid flow | Billing implementation and provider sandbox acceptance, or explicit free-alpha scope |
| 20 | Sign-out and deletion | Sign-out/in, authenticated deletion, another login rejected; fixture removed | Production approved backend rollout |

All rows remain release-acceptance open until the declared scope and actual outstanding checks are signed off. Billing, coordinated repair and any scope exception require owner decision; do not claim all 20 pass if not tested.

## 2026-12-30 follow-up — NO-GO maintained

- Rechecked GitHub Actions run 52667615518: Chrome, WebKit and iOS remain completed successfully on the original RC1. New follow-up tests do not inherit that hosted evidence for a different commit.
- Read-only staging database check: 19 public tables, zero without RLS, 3 expected private buckets, deletion batch and cleanup routines present, deletion trigger enabled, service execution allowed and unexpected client execution denied; repair automation paused, all 3 expected intake tables present, zero disposable QA accounts. No customer records read and no database mutations.
- Added `scripts/verify-staging-preview.mjs` and three regression tests: strict staging origin and backend binding, exact deployed HTML and all JS/CSS asset bytes, required tenant-intake CORS allow/deny behavior. This intentionally refuses production, redirects, stale HTML/JS/CSS and other origins. This is a non-mutating acceptance check, not a replacement for hosted browser workflow tests. If Vercel assigns a different stable project origin, verify it and rebuild/revalidate the package and update the explicit gate before use.
- Local typecheck, 72 unit/integration tests (including synthetic encrypted database/object recovery), render tests, both DB suites and production-mode build passed using lockfile-matched existing dependencies and Node 18 with experimental Web Crypto enabled. Clean dependency installation was blocked by unavailable npm cache/network; CI Node 24 remains the required final environment. The new follow-up has not been pushed to avoid premature hosted fixture consumption or unintended deployment.
- Staging project upload still awaits Chrome file access permission or manual folder selection. Do not configure PUBLIC_APP_URL, redeploy staging functions, or provision fresh QA accounts until the actual isolated Vercel host is verified. No alert delivery has been verified. No production release, schema, configuration, repair messaging, or data export changes authorized.

Next: manually upload the staging-only package `home-harbor-rc1-staging-20261229` to the separate Vercel project. Verify routing/assets before synchronizing staging functions, then run `node scripts/verify-staging-preview.mjs https://home-harbor-rc1-staging-20261229.vercel.app ../home-harbor-rc1-staging-20261229`. Provision fresh disposable accounts only for scoped hosted acceptance and clean up afterwards. Remaining workflow scope and monitoring alert-delivery/production recovery decisions must be closed before GO.

## 2026-12-30 — isolated hosted staging tenant intake acceptance

- Vercel Drop created separate free Hobby project `home-harbor-rc1-staging-20261229`, stable origin `https://home-harbor-rc1-staging-20261229.vercel.app`. Project dashboard confirms Ready and only its staging domain. Chrome real browser opened `/`, `/request/` (safe unavailable screen without token), `/privacy/`, `/support/`. No production deployment or domain touched.
- Staging Supabase `rimxpwofskvcylgcrrvw`: set PUBLIC_APP_URL to exact staging origin; changed staging Auth Site URL and added exact root redirect allowlist. Redeployed tenant-intake and delete-account as active v3 using exact RC1 bundles; compared all returned source files to committed files and every file matched. Preserved handler-based authentication and paused dispatch.
- Actual hosted Chrome QA journey: synthetic confirmed owner login, duplex onboarding and tenant/unit/lease fields; cloud-sync confirmed; generated and copied unit link, Preview tenant portal opened the correct origin, submitted a synthetic plumbing request, confirmation receipt and separate public tracking navigation verified; landlord inbox showed request and manual status changes propagated to tenant (Reported → In progress → Resolved); history and repair filter displayed the record; approval for dispatch disabled. Disabled link from unit management, confirmed tracking became unavailable. No attachment used in this particular browser journey (prior hosted matrix tested attachments and idempotency). No actual tenant or vendor contacted.
- Account deletion in hosted Chrome with fixture password and confirmation succeeded, returned to welcome, remained signed out after reload, rejected the removed credentials. Staging metadata query confirmed zero fixture auth users, portfolios, grants, receipts, storage objects; repair paused. No synthetic credentials retained.
- Created SHA-256 manifest for exact local static package without uploading any bundle or key. Added branch-only CI smoke workflow for hosted route HTTP/cache/referrer checks, byte identity of all five JS/CSS assets and intake preflight allow/deny. Local 10 focused tests passed; actual remote job outcome pending. Shell DNS restricted, browser UI does not prove headers or byte identity.
- Remaining gates: clean Node24 candidate verify, final hosted platform rerun with fresh scoped secrets, full outstanding UI/real email workflows, monitoring notification delivery and recovery scope signoff, explicit billing/repair automation release scope. Production stays NO-GO.

### Hosted CI and alert evidence (same day)

- Remote evidence branch `release/rc1-recovery-rehearsal`, candidate commit `54e94f738fe76ff8c049a78af4b1fbd018d3f501`; clean Node 24 [verification run 52783644862](https://github.com/khumbo012/Home_Harbor/actions/runs/52783644862) completed successfully (dependency install, full verify, iOS sync; 72 tests). The original RC1/main branches were not modified.
- [Staging evidence run 52783645065](https://github.com/khumbo012/Home_Harbor/actions/runs/52783645065) first failed because the uploaded site's private route did not return the required cache-control header. On the isolated staging project only, published active CDN rule `Protect private intake and repair links` for `^/(request|repair)(/.*)?$`, setting `Cache-Control: no-store` and `Referrer-Policy: no-referrer`. Reran the failed job: success, all four public routes HTTP 200, exact HTML and five JS/CSS asset hashes matched, tenant intake allowed-origin and denied-foreign-origin CORS preflight passed. Full global header and repair deep-link parity still need verification.
- The GitHub failure notification for that exact workflow and commit was independently observed in the approved mailbox. This validates a one-off CI failure alert, not continuous monitoring or all support/incident channels. Scheduled monitoring is not active on the default branch.
- Synthetic encrypted database/object recovery drill passed; production backup, offsite destination, and actually restoring production data were not performed or authorized. Original platform matrix remains historical; no claim of a new Chrome/WebKit/iOS full regression following staging function synchronization. Production freeze and NO-GO remain in effect.

## 2026-12-30 — additional P0 hosted acceptance

- Approved disposable Gmail alias: actual hosted signup sent confirmation, email arrived, issuer was staging Supabase and redirect matched exact staging origin. Followed link, landed onboarding. Actual password reset sent and received, verified matching issuer and destination, changed password, old password rejected, new password accepted and portfolio restored. Credentials not saved or recorded. Account deletion after testing returned welcome; independent staging SQL verified zero matching users, portfolios, storage objects. No production data or settings touched.
- Actual Chrome UI: property with two units and initial tenant/lease created, property edited and cloud-synced; tenant name/rent edit persisted; invalid overlapping renewal blocked; future decision saved without altering current terms and history persisted; edited synthetic lease to expire yesterday then applied valid renewal today, updated rent/dates and removed attention item; second tenant filled vacant unit, safe deletion of history-free tenant restored vacancy; history-bearing tenant deletion correctly blocked. Created second empty property but removal confirmation was interrupted by Chrome automation/dialog issue and was not independently verified. Reopened browser and verified persisted data; no physical device or actual network interruption verified.
- Equipment record with linked recurring task created, HVAC template every 90 days, completed task and successor date 2027-03-30 shown, sync and reauthentication read-back. Service history persisted and last service date updated. Document metadata create, view (explicit No file attached), edit, remove and zero count verified. Actual binary file picker blocked by Chrome extension file-access permission; prior API binary tests are supplemental only. Equipment edit/archive, task reschedule/undo, binary file replace/open and physical device recovery remain open.
- Recovery/monitor/offline focused suite rerun 12/12 passed locally with dependency lock-matched existing modules. Synthetic encrypted recovery scope approved; no production export or paid plans. Detailed owner-assisted physical device checklist and production backup procedure in operations runbook. Simulator service unavailable in current local execution environment.
- Hourly staging-only ChatGPT condition watch created and active; first run generated an inconclusive access-error alert (not an outage), delivery status unknown. Attempted staging-only provider Cron/pg_net option, found broad default function authorization could not be restricted with available role, rolled back both extensions and empty private schema before scheduling any job. Verified zero trial extensions/schemas, zero public tables without RLS and zero fixture auth users. Owner approved distinct private GitHub monitoring repo; created `khumbo012/Home_Harbor_Staging_Monitor`, default branch only in that isolated repo. Commit `d05398ee5de0a4854076e6e7ca4cedef5a7949ce` contains hourly route monitor, safe unit tests and manual synthetic alert failure input. Monitoring execution verification pending. Main Home_Harbor application repository/default branch not changed.
- Dedicated monitoring repo first [run 52790771986](https://github.com/khumbo012/Home_Harbor_Staging_Monitor/actions/runs/52790771986) completed green with unit checks and four live route checks: `/` 200 (609 ms), `/request/` 200 (572 ms), `/privacy/` 200 (571 ms), `/support/` 200 (573 ms), all zero issue codes including intake headers. Manual [alert rehearsal 52791088004](https://github.com/khumbo012/Home_Harbor_Staging_Monitor/actions/runs/52791088004) deliberately failed only the synthetic alert step after unit/live checks succeeded, and matching GitHub failure email independently observed in owner mailbox. Hourly schedule is configured on separate monitor main; first scheduled invocation not yet observed. Secondary ChatGPT watch updated to inspect GitHub run evidence and detect stale checks rather than inaccessible direct HTTP. No application deploy or production change. Remain NO-GO until physical device, lifecycle gaps and approved production readiness are closed.
