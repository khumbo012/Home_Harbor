# Existing application audit
Local source review • 21 December 2026

**Readiness** The local build and focused suite pass. No deployment, production schema, backup, provider configuration or cross-account behavior was verified. The requested directory has no Git metadata. Confirm the canonical checkout and preserve a rollback snapshot before edits. The sibling checkout was excluded.

## Evidence by layer

|Source|Observed behavior|Gap or risk|
|---|---|---|
|package.json, vite.config.ts, src/styles|Vite, React, TS, Tailwind v4, shared theme and accessible primitives|Vite build alone gives no type or workflow assurance. Package still uses scaffold identity.|
|src/app/App.tsx, components/app-shell.tsx|State-driven Today, Properties, Tasks, Docs, Settings. Detail, forms, onboarding, auth and account flows share App.tsx.|Add Repairs and More in existing shell. Preserve deep links and back state. Split screen logic incrementally.|
|src/app/data.ts, portfolioBoundary.mjs|Sample INITIAL_DATA and named profile exist. App uses stock image fallbacks for property creation.|Sample definitions alone do not prove runtime seeding. Replace fallback identities and photos with empty labels and verify fresh accounts.|
|services.ts, portfolioSync.mjs, schema.sql|Supabase Auth, owner JSON portfolio, updated_at conditional writes, feedback, analytics, requests and private document URLs.|Unit count lacks durable unit identity. Aggregate writes make unrelated edits conflict. Audit stale loads, account switch and direct writes.|
|App.tsx deleteRecord, toggleTask|Property removal filters related collections. Document removal filters metadata. Completion toast follows local status change.|Archive instead. Reconcile storage objects. Defer success until persistence and support occurrence history.|
|tenant-intake/index.ts, tenant-intake.sql|Owner copy/revoke by property, UUID token lookup, source/property/owner throttles, bounded multipart with one file and RPC.|No tenancy binding or visible retry key. Raw token retrieval. Confirm grants applied and prevent stale links after turnover.|
|src/app/repairs, functions/_shared, migrations|View models, repository, role views, versioned jobs, events, outbox, worker and Twilio SMS/voice callbacks.|Paused repair-api blocks non-view actions. Separate manual recording from automation and reconcile legacy maintenance vs request vs job IDs.|
|account-deletion.sql, delete-account, services.ts|Fresh password proof and Edge deletion path exist.|Verify interruption cleanup across all buckets, auth and future billing. No complete export established.|
|vercel.json, public/sw.js, IOS.md, ios/App|Vercel SPA rewrites, no-referrer, no-store on capability routes, shell cache, Capacitor iOS.|Exercise cold deep links, stale caches, safe areas and keyboard on device. Verify iOS assets match release.|
|.env.example, supabase/config.toml, repair-runtime-setup.sql, repair-schedule.sql|Public URL, Supabase URL/anon key, support address and pause flag. Handler-level auth for five functions. Separate operational SQL.|Confirm actual migration order, server pause and secret rotation. Prior security report flags shared credentials. No secret values inspected or reproduced.|

## Verification record
Local npm run build passed with a chunk warning above 500 kB. node --test tests/*.test.mjs passed 35/35 across deletion, reliability, repair logic/presentation, security boundaries and intake. Database integration, browser scripts, native testing, remote RLS, messaging and payment flows were not run. No live traffic needed.

Dedicated equipment, immutable service history, tenancy versions, recurring schedules, notification delivery and provider entitlements require new persistence. The adjacent design archive was reviewed via the same-size Downloads copy, excluding Earlier-versions. Byte identity with the upload was not independently established.
