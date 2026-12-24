# One responsive application
```mermaid
flowchart TD
  A[Web and Capacitor] --> B[Session and public routes]
  B --> C[Lazy owner workspace]
  C --> D[Feature screens]
  D --> E[Domain rules]
  C --> F[Portfolio sync and repositories]
  B --> G[Scoped Edge commands]
  F --> H[Supabase Auth Storage and Postgres]
  G --> H
  H --> I[Paused repair outbox]
```
App owns auth routing and remounts keyed owners. Features reuse the shell and theme. Keep cross-screen calculations in domain or schedules.mjs. Repositories in data implement the services facade. Preserve the separate repair module and server decisions. Extract portfolio mutation commands next, one transaction at a time. Continue to use one managed backend per environment. Add server-side paging once history or traffic measurements justify changing owner reads. Avoid duplicate caches of owner data.

## Development
Use Node 24, npm ci, npm run verify, npm run dev. Configure local public variables in ignored .env.local. Use independent preview and production project settings. Keep secrets in Edge settings. The GitHub workflow only verifies builds. Production changes require human review. Use npm run ios:sync in a disposable checkout to refresh native resources.
