# Audit scope and findings
Reviewed the working tree, including untracked code, against AGENTS.md and the prior phase notes. React 18, TypeScript, Vite 6, Tailwind 4, Capacitor 8 iOS and Supabase are in use. Vercel configuration and a web staging script exist. The old system diagram includes prospective billing and workflow features. No live infrastructure inventory was performed.

## Before
```mermaid
flowchart TD
  A[Web and iOS] --> B[App.tsx screens and mutations]
  B --> C[services.ts]
  B --> D[Repair views and API]
  C --> E[Supabase]
  D --> E
```

## Actual UI inventory
Tab types in src/app/types.ts define dashboard, tenants, more, repairs, properties, tasks, documents and settings. harbor-context.ts defines 20 nested routes including equipment, asset, history, contractors, alerts, preferences, plans, billing, cancel, limit, document, tenant, lease, link, task, templates, profile, linkReady, activation and offline. Five panels cover assetForm, replacement, service, contractor and quick. Other views include entry, login/signup, reset/recovery, onboarding, setup errors, property detail, request drawer, record editor, feedback, analytics, terms, privacy, support, deletion, tenant submission/tracking and repair portal. These overlap by route and state. No unique 49-screen count was established.

## Boundaries
The original App mixed auth, date-sensitive prioritization, modal rendering and persistence. The service module mixed deletion credentials with analytics and uploads. The replacement modules share one client and retain the services import path. Repair components retain their own API. Large UI primitives and optional libraries remain installed because a full dead-export and dependency-cycle analysis is outstanding. Review the residual risks in TECHNICAL_DEBT.md. No production data or customer communications were used.
