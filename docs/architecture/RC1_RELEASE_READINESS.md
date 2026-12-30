# Home Harbor RC1 — release acceptance
Date: 2026-12-29 (Louisville). Base: 7e1652199334e89b77c6d96091deef56daa62173, refactor/harbor-modules. GitHub browser confirmed the branch head; initial branch status was successful historically, not evidence of a fresh candidate test. Candidate is a separate source tree and patch, not a pushed commit or deployed release.

## Decision: HOLD public rollout; candidate source ready for staging acceptance

### Live production findings (read-only)
- https://home-harbor.vercel.app/ loaded the application shell; canonical https://home-harbor.vercel.app/request/ returned Vercel 404 NOT_FOUND. No token, private records or requests were submitted. Source already emits dist/request/index.html, so deployment must use the correct build directory and pass actual preview route smoke tests.
- Production tenant-intake v1 is active. All five returned source bundle files matched the base commit exactly (ignoring terminal newline differences). Do not redeploy blindly.
- Production **does not have** delete-account Edge Function, account_file_batch(uuid), cleanup_deleted_owner(), or home_harbor_cleanup trigger. Staging has all four. Production deletion UI depends on those exact components; do not enable public rollout until the backend is installed and verified.
- Staging and production both have 19 public tables, all with RLS enabled, and documents, tenant-request-files, repair-photos buckets are private. This is metadata, not full policy behavior validation.
- Both repair_integration_control rows reported paused=true. Keep it paused. Staging has 3 functions including delete-account, production has 4 (tenant-intake, repair-api, repair-worker, repair-twilio).
- Staging advisor warnings: mutable search_path for set_updated_at and grant EXECUTE on guard_coordinated_request for anon/authenticated; production metadata showed guard permissions revoked. Review staging parity, do not widen RLS. Both have intentional service-only no-policy tables. Production leaked-password protection advisor warning needs owner review. https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection
- Staging tenant-intake handler and most dependencies matched source; shared repair-server.ts differed by two bytes. Review staged origin configuration/function parity before any redeploy.

## Graph-directed impact analysis
| Blocker | Graph path from commit | Screens / workflows | Candidate action |
|---|---|---|---|
| Public intake/tracking 404 | App.tsx -> domain/requestRoute.tsx; data/requests.ts -> api:tenant-intake; repairs/RequestStatus.tsx -> api:tenant-intake; scripts/public-routes.mjs | 7/12/17/34/36/43/44/45; workflow 5/6/17 | Require route HTML and corresponding JS/CSS in build; no-store rewrite validation; hosted HTTP smoke script |
| Account deletion absent in production | data/account.ts -> api:delete-account -> supabase/functions/delete-account/index.ts -> _shared/account-deletion.mjs -> account_file_batch RPC; supabase/account-deletion.sql | 13/22; workflow 20 | Existing SQL and function bundled for separate approved rollout; PGlite and unit checks passed |
| False-positive QA status | tests/screen-run.mjs, tests/screen-build.mjs, tests/hosted-browser.mjs, tests/ios-screens.sh | All 49/20 | Explicit unique per-screen PASS and required hosted operation evidence; CI require_hosted switch fails if any disposable account fixture missing |
| Wrong environment / unsafe dispatch | scripts/stage-web-deployment.mjs; data/client.ts; repairs/useRepairOwnerViewModel.ts | All | Validate project/target, allowed public key format, explicit public HTTPS origin, monitored email, paused dispatch; rebuild under validated environment before staging static site |
| Provisional billing / paused repair | screen:1-4, workflow:8/9/19, repairs API/engine | 1–4,38,45 | Do not activate paid or automated features; verify manual scope and disabled billing behavior |
| Offline and auth | portfolioSync.mjs, portfolioBoundary.mjs, Auth.tsx, App.tsx | 8–14,35/36; workflows 1/2/18 | Local evidence passed; real email delivery and device restart remain mandatory acceptance |

## New candidate changes
- scripts/release-check.mjs: local artifact check, required private route header contract, guarded environment matching and HTTP smoke tests. Does not transmit auth credentials or submit requests.
- scripts/stage-web-deployment.mjs: fail closed before constructing a deployment directory; rebuild with explicitly validated environment, reject wrong project/stale fixture build, copy only compiled files and config.
- tests/release-gate.test.mjs: four regression tests for bad configuration, missing/stale routes and assets, bad hosted responses/headers.
- tests/verify-qa-report.mjs and tests/qa-evidence.test.mjs: enforce 49 explicit sequential PASS results and all required hosted operation labels including verified account removal; two regression tests reject incomplete/falsely green reports. Hosted assertions still do not cover the full user-visible journeys.
- screen test build, browser runner, hosted runner, iOS runner use evidence validator; GitHub workflow accepts require_hosted=true for release gate (missing secrets fail, not silently skip).
- README corrects obsolete tenant link shape to revocable opaque fragment capability.
- No feature redesign, billing enablement, automation change, real-data mutation, repository commit, or deployment.

## Verification on candidate
- Node 24.24.0, existing locally installed dependencies (not clean npm ci).
- npm run verify: 62/62 unit/regression tests; typecheck; render/command suite; 41 of 49 static screen assertions; both isolated PGlite database suites; Vite production-mode build; all physical public entries and referenced assets passed.
- Unconfigured release:stage intentionally rejected (no explicit target or release environment). This source is NOT an authorized deployable artifact; local build is unconfigured and never ship it.
- Local Chrome: browser process closed before launching fixture. WebKit binary absent; CoreSimulator service inaccessible; localhost bind EPERM; DNS from shell blocked GitHub/Vercel/package registry. Native and browser runs not completed in this session. Hosted disposable credentials not configured; no hosted writes or fresh hosted journey run.
- GitHub branch head matched 7e16521; remote status green for previous commit, not candidate. No CI candidate run was queued; existing temporary fixture secrets cannot be assumed present.
- See qa-results/rc-verify.log and the per-screen/per-workflow matrices. Eight static omissions are unexecuted, not failures. 20 mapped workflows do not mean 20 end-to-end passes.

## Staging runbook (no production changes)
1. Review the patch and apply on a branch from the exact base commit. Use Node 24, npm ci and npm run verify.
2. Provision 3 distinct disposable confirmed accounts in Home Harbor Staging: qa-<random UUID>@example.invalid, exact generated Auth user ID stored separately in fixture secret; random temporary password and staging publishable key. Do not use production, service-role key or real accounts. Configure per-platform temporary Actions secrets as documented in HOSTED_QA.md; remove them and verify staging fixture cleanup after the run.
3. Dispatch Home Harbor screen checks on the candidate branch with require_hosted=true; require all 49 results on Chrome, WebKit and iOS plus hosted evidence and isolated browser journeys; do not accept only the green job summary.
4. Configure a separate staging preview origin in the staging function PUBLIC_APP_URL and approved auth redirect configuration, using existing dashboard tooling and separate approval for changes. Verify repair dispatch remains paused. Build/stage with explicitly exported:
   - HH_RELEASE_TARGET=staging
   - VITE_SUPABASE_URL matching the staging project
   - VITE_SUPABASE_ANON_KEY (publishable or legacy anon, never a service-role or secret)
   - VITE_PUBLIC_APP_URL=<HTTPS staging preview origin, not production>
   - VITE_REPAIR_AUTOMATION_PAUSED=true
   - VITE_SUPPORT_EMAIL=<monitored support mailbox approved by owner>
   Run npm run release:stage, which builds then writes an isolated static deployment directory (no deploy). Verify key against project dashboard; format checks are not proof of validity.
5. Deploy preview only with approval/configuration. Run npm run release:smoke -- https://PREVIEW_HOST (GET only: /, /request/, /privacy/, /support/ must all return app HTML; request route must be no-store and no-referrer). Exercise real public intake and tracking navigation with disposable grants only; test signup/confirmation/password recovery on controlled QA inbox; verify offline device restart, native key/focus/overflow. Review remaining 20 workflow matrix.
6. Keep billing checkout disabled and coordinated booking/dispatch paused; approval to move to a limited free alpha requires intentional scope decision. Full commercial launch needs subscription enforcement and coordinated repair acceptance.

## Production rollout — separate approval required
1. Confirm staging gates and approved scope; confirm support email and rollback recovery. Keep prior deployment intact and verify database backup/restore plan before any DDL.
2. Apply existing supabase/account-deletion.sql as a reviewed transaction in production after verifying tables and absence of account_file_batch, cleanup_deleted_owner and home_harbor_cleanup. Do not reapply the entire schema or migrations. Verify trigger existence and absence of anon/authenticated EXECUTE; service_role has account_file_batch execute. The isolated SQL tests validate owner isolation, files-before-deletion and cascade; use staging disposable accounts for deletion.
3. Deploy delete-account only from candidate supabase/functions/delete-account/index.ts with _shared/account-deletion.mjs, _shared/repair-server.ts, _shared/repair-engine.mjs and deno.json. Keep existing Supabase config verify_jwt=false because the handler explicitly checks a verified access token, recent password proof, owner-confirmation header and CORS. Never allow unauthenticated deletion. Verify deployment metadata + no-auth rejection, without deleting any real accounts.
4. Build with HH_RELEASE_TARGET=production, correct production public key/origin, monitored support and paused repair flag; npm run release:stage. Publish verified static stage to correct Vercel project only after approval; confirm PREVIEW route smoke before promoting, then production smoke immediately. Never ship the unconfigured local verify build. Tenant intake's production source bundle matches base: no change needed unless staging proof identifies a concrete discrepancy.
5. Rollback frontend to previous deployment on regression; stop rollout and review backend restore plan before reversing any database deletion-related control. Do not remove safety triggers merely to make a test pass.
6. Explicit signoff: no open critical routes, auth/deletion, tenancy isolation, or data-loss issues; independent native/browser/hosted results; approved support/privacy; monitored errors; provider paused; purchase UI provisional. No public release approval assumed.

## Outstanding decisions
- Monitored Home Harbor support mailbox; release target origin for staging.
- Fresh three disposable staging credentials supplied via approved secure CI secrets, not chat.
- Separate approval for production account-deletion SQL and Edge Function, and subsequent Vercel production promotion.

## Stabilization update — 2026-12-29
- Applied RC1 to an isolated local release/rc1-stabilization-20261229 branch from the exact base. Original working tree and production unchanged. Previous RC1 evidence above remains historical.
- Fresh full local verify passed: 66/66 tests (includes three monitoring tests and a synthetic real-schema PGlite snapshot/restore drill), typecheck, 41/49 static checks, render checks, both DB suites and built public-route/assets verification. The eight static omissions are not counted as passed. No updated build has been deployed.
- Added hourly public smoke workflow, read-only health SQL and operations runbook. Executed the health SQL on both projects: all public tables protected by RLS (19 each), three expected private buckets, repair paused. Staging deletion batch, cleanup and trigger true, service role grant true, no unauthorized execute. Production deletion batch, cleanup, trigger and service grant absent. No real production account was deleted.
- Production public shell monitor could not reach the host from the restricted local shell; prior browser observation of /request/ HTTP 404 remains the last verified live route result. Browser/simulator hosted acceptance still pending; network prevented remote branch publish.
- Owner approved khumbophiri14@gmail.com as release support email, and will provision or refresh three staging-only QA fixture secrets via secure GitHub Actions setup. No passwords requested or accessed. Preview origin, CI dispatch, backup destination and restore demonstration, production DDL/function approval and promotion remain open.
- The production smoke schedule is source only; it becomes active once on the default branch and enabled. Notification delivery, uptime and backup RPO/RTO targets remain unverified. No live backups copied.
