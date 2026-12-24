# Local changes
1. Preserved existing work on refactor/harbor-modules. Fixed Terms, type imports, filter and timer types. Added validation and tests for invalid cloud and pending collections.
2. Extracted screens, rules, data adapters and the deferred workspace. Kept services as an import facade. Updated preview and render fixtures to import real modules.
3. Added a pending collection constraint, plan configuration, static caching restrictions, memoized badge, reduced telemetry, CI and local verification. No source file removed. No production action.

## Modified in place
package.json, package-lock.json, public/sw.js, src/app/App.tsx, src/app/services.ts, src/app/portfolioBoundary.mjs, src/app/portfolioSync.mjs, src/app/components/operations-pages.tsx, tests/operations-preview.tsx, tests/phase3-render.mjs, tests/reliability.test.mjs, tests/security-boundaries.test.mjs, tests/owner-database.mjs.

## Added
- docs/architecture/API_CONTRACTS.md
- docs/architecture/ARCHITECTURE_SCORECARD.md
- docs/architecture/BASELINE.md
- docs/architecture/BUSINESS_RULES.md
- docs/architecture/CODEBASE_AUDIT.md
- docs/architecture/DATABASE_DESIGN.md
- docs/architecture/INFRASTRUCTURE_COSTS.md
- docs/architecture/LAUNCH_READINESS.md
- docs/architecture/MIGRATION_PLAN.md
- docs/architecture/PERFORMANCE_REPORT.md
- docs/architecture/REFACTOR_CHANGELOG.md
- docs/architecture/SECURITY_MODEL.md
- docs/architecture/TARGET_ARCHITECTURE.md
- docs/architecture/TECHNICAL_DEBT.md
- docs/architecture/TEST_COVERAGE.md
- src/app/data/account.ts
- src/app/data/analytics.ts
- src/app/data/client.ts
- src/app/data/documents.ts
- src/app/data/feedback.ts
- src/app/data/portfolio.ts
- src/app/data/requests.ts
- src/app/domain/activity.tsx
- src/app/domain/attention.tsx
- src/app/domain/plans.ts
- src/app/domain/requestRoute.tsx
- src/app/features/Auth.tsx
- src/app/features/Dashboard.tsx
- src/app/features/Documents.tsx
- src/app/features/Fields.tsx
- src/app/features/Onboarding.tsx
- src/app/features/OperationSheet.tsx
- src/app/features/OwnerWorkspace.tsx
- src/app/features/Properties.tsx
- src/app/features/RecordEditor.tsx
- src/app/features/RequestReview.tsx
- src/app/features/Settings.tsx
- src/app/features/Tasks.tsx
- src/app/features/TenantRequest.tsx
- .github/workflows/verify.yml
- tsconfig.json
- tests/static-cache.test.mjs
- supabase/migrations/202612210004_portfolio_shape.sql
