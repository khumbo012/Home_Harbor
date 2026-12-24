# Home Harbor Security and Design Audit

Date: 2026-12-10. Scope: local React/Vite/Capacitor app, repair Edge Functions, checked-in SQL, dependency advisories, and public hosting headers. This is not a penetration test or certification of deployed database policies.

## Batch 1 follow-up (local only)

This section supersedes the original findings below. No live changes were made.
- Removed reset/replay and sample onboarding. Existing collections skip first-time setup. No historical records were purged.
- Public submissions now use tenant-intake, not direct storage/table writes. Owner JWT is verified for copy/revoke. The link is a bearer secret in the fragment; share only with residents. Revocation affects everyone using that property's link.
- Limits: 25 attempts per source per 10 minutes, 12 per property and 60 per owner per hour, 15 file attempts per property per day. Verify gateway handling of forwarded IP headers before relying on the supplementary source limit. Property and owner quotas are independent. Provide direct contact for emergencies or exhausted quotas.
- One private JPEG/PNG/WebP/HEIC/PDF up to 5 MiB; header signatures are not malware scanning. Monitor orphaned files after partial network failures. Owner download URLs last 60 seconds.
- Build now rejects recognized private client credentials. Revoke previously shared GitHub tokens and replace the disclosed Supabase secret through the provider dashboards. Update dependent services securely before disabling the old key. Do not paste secrets into the app or chat.
- npm audit returned zero findings after compatible updates and a tar 8 override; build and iOS sync passed. Retest platform generation after Capacitor upgrades.

### Coordinated rollout checklist

1. Back up the current schema and confirm owner-only SELECT policies, the private tenant-request-files bucket, and repair coordination columns. Check for additional broad storage policies. Keep repair automation disabled.
2. Test on staging first. Deploy supabase/functions/tenant-intake with its shared imports and supabase/config.toml. Set PUBLIC_APP_URL to the canonical HTTPS app origin; leave ALLOW_LOCAL_DEVELOPMENT off in production. Do not expose the server key.
3. In a maintenance window apply supabase/tenant-intake.sql after the base and repair schemas and publish the matching web build and service worker. Older clients will stop submitting. Upgrade owner clients and replace all old tenant links. Do not fall back to anonymous writes.
4. On iPhone, sign in with a test owner, copy a synced property's link, open in private Safari, submit a small image and verify only the intended owner can download it. Check a second owner cannot read it. Revoke and retry the old link, then copy a replacement. Test oversized files, unsupported formats and rate limits on staging only.
5. Verify new hosting headers and no-store on request/repair pages. Confirm scheduler remains disabled. If rollout fails, temporarily suspend intake and direct tenants to owners instead of restoring unrestricted writes.

## Original audit summary

Fixed account-boundary leakage, bypassable repair request-size checks, missing hosting clickjacking defenses, and multiple dependency advisories in local code. Added project design rules and accessible primary-action contrast. Remaining public-intake abuse protection and one development dependency advisory prevent an all-clear for public release.

## High Priority

### 1. Cross-account cached portfolio inheritance - fixed locally
- Location: `src/app/App.tsx:1627`, `src/app/portfolioBoundary.mjs:1`.
- Evidence before fix: cloud data was merged with `INITIAL_DATA`, and null profile/data or a missing cloud row left the previous account's state intact. Autosave subsequently used the newly signed-in account ID.
- Impact: on a shared device, a new/incomplete account could receive another owner's cached portfolio or demonstration records, including an unintended cloud copy.
- Fix: always replace all collections and profile from the loaded account; missing fields use empty collections. Clear sensitive state/cache on sign-out. Scope autosave, request refresh, and notifications to the successfully loaded user ID.
- Verification: missing/partial portfolio regression tests preserve real cloud records and reject inheritance. Browser sign-in regression checks pass. Real multi-account native testing remains recommended.

### 2. Public tenant submissions and uploads permit abuse - unresolved release blocker
- Location: `supabase/schema.sql:167` and `supabase/schema.sql:187`.
- Evidence: insert policies use `with check (true)` for tenant requests and only `bucket_id = 'tenant-request-files'` for anonymous uploads. The bucket declaration specifies no size/MIME limits in this file.
- Impact: an unauthenticated client can bypass the visible form, forge owner/property/status fields, flood requests, or consume storage. This does not demonstrate anonymous read access; owner SELECT policies are present.
- Required fix: introduce a validated public-intake endpoint, revocable random property capabilities, per-source/property rate limits, server-side schema/ownership checks, constrained file size/types, and signed upload grants. Then remove direct anonymous INSERT access in the same rollout.
- Deployment caveat: live database policies/bucket limits and external rate limiting were not inspected. Verify them before deciding the exact exposure. No live policies were disabled, because doing so without an intake replacement would break tenant submissions.

### 3. Previously shared credentials require rotation - user action
- Evidence: GitHub credentials and a Supabase secret key were shared in this conversation previously. No secret values are reproduced in this report.
- Impact: any still-valid exposed credential may permit unauthorized access within its scope.
- Required action: revoke the exposed GitHub tokens and rotate the Supabase secret. Verify deployment secrets and repository history separately. A scan of current `src`, `public`, and `supabase` files found no matching hard-coded GitHub/Supabase secret-key patterns; this is not proof that credentials have been revoked or history is clean.

### 4. Dependency advisories - mostly fixed; one development advisory remains
- Locations: `package.json`, `package-lock.json`.
- Fixed: React Router pinned to 7.18.7; transitive `ws` updated; Vite and its override updated to 6.4.6; compatible transitive updates applied with lifecycle scripts disabled.
- Scope note: React Router is not imported in current source, and many reported advisories concern server-rendering features this static app does not use. They are dependency findings, not demonstrated app-level remote execution.
- Remaining: `tar@7.5.24` is pulled by Capacitor CLI and Tailwind oxide; npm still reports a high-severity advisory. Compatible update attempts did not resolve it. Updating its parents or overriding to a new major needs isolated compatibility verification, not a forced dependency rewrite.
- Production-only dependency audit is clean at audit time; this does not cover Deno's npm imports or historical credentials.

## Medium Priority

### 5. Request-size check trusted optional Content-Length - fixed locally
- Locations: `supabase/functions/repair-api/index.ts:13`, `supabase/functions/_shared/request-body.mjs:1`.
- Evidence before fix: `Number(request.headers.get('content-length') || 0)` preceded an unbounded `request.json()` call.
- Impact: requests with missing/understated headers bypassed the intended 64 KB application limit; upstream hosting limits may mitigate resource exhaustion but were not assumed.
- Fix: count actual streamed bytes before parsing, cancel oversize streams, reject non-object JSON. Regression tests cover missing and understated lengths.
- Deployment: Edge Function changes are not deployed by this audit.

### 6. Missing clickjacking defense - fixed in hosting configuration, not deployed
- Location: `vercel.json:15`.
- Evidence: the live root response had no X-Frame-Options or CSP frame-ancestors header during this audit.
- Fix: add DENY plus CSP `frame-ancestors 'none'; object-src 'none'; base-uri 'self'`. Existing no-referrer/nosniff remain.
- Scope: this is a limited defense-in-depth policy, not a full script-source CSP. Verify headers after deployment; no deployment was initiated.

## Design Audit

- Added `AGENTS.md` with actual component paths, semantic tokens, 8px spacing, mobile safe-area/keyboard requirements, 44px controls, 16px inputs, accessible states, and backend authority boundaries.
- Replaced remaining raw status/document color utilities in `src/app/utils.ts` with semantic tokens.
- Changed primary action blue from #0A84FF to #0066CC: white text now exceeds 4.5:1 contrast on the primary fill. This does not certify every translucent surface or dark-mode combination.
- Added reduced-motion support. Existing wider card/radius inconsistencies are documented for gradual alignment rather than a breaking redesign.
- Figma tools are unavailable in this session. Rules were derived from the repository, not from the Figma tool/template or an inspected design file.

## Sentry Check

The `sentry` CLI is not installed, so production issues/events could not be queried. No monitoring integration was created and no telemetry was sent. To enable a later read-only audit, install the official CLI and authenticate locally; never paste an auth token in chat.

## Verification and Deployment Boundaries

- 25 security-boundary, repair-engine, and presentation tests pass.
- Playwright sign-in failure recovery and phone/landscape layout checks pass.
- Production build and Capacitor iOS asset sync pass.
- No live database changes, function deployments, messages, calls, or automation reactivation were performed.
- Rebuild/install the native app and verify multi-account sign-out/sign-in on a device before release. The simulator currently installed before this audit does not automatically receive newly synced assets.
