# Risk register
Effort estimates are engineering days. Priority denotes original impact. No confirmed P0 remains from the checks run.

|ID|Location and behavior|Impact and correction|Effort / risk / test|
|---|---|---|---|
|P1-01|Original App.tsx 802,804 used undefined privacy|Terms crashed. Fixed by rendering the actual Terms branch.|0.25 low, render Terms|
|P1-02|portfolioBoundary.mjs and portfolioSync.mjs accepted wrong collection types|Bad snapshots break lists or replay invalid writes. Guarded types locally and prepared SQL. Item schemas remain partial.|1 medium, malformed local and remote records plus DB denial|
|P1-03|public/sw.js fetch cached arbitrary same-origin GETs|Potential retention of private responses. Restricted to shell and assets, bumped version. Verify offline upgrade.|0.5 medium, cache bypass and offline browser|
|P1-04|data/documents.ts uploadDocumentFile and OwnerWorkspace.save|Uploading before JSON confirmation risks orphan files. Reconcile reserved objects using hh_files before enabling cleanup.|2 high, interrupted saves and cross-owner tests|
|P1-05|portfolioSync.persist and start|Pending records live on device. Browser storage failure or conflicting tabs can stop edits. Keep conflict visible and offer reviewed recovery.|2 high, interrupted save, account switch, simultaneous tabs|
|P2-06|features/OwnerWorkspace.tsx save/deleteRecord|821 lines still couple screen state and commands. Extract per-record mutations with parity tests.|3 medium, CRUD and undo|
|P2-07|data/requests.ts loadTenantRequests|100-row paging loads full history. Measure bytes and request time before adding server summaries.|1 medium, older open requests and equal timestamps|
|P2-08|domain/attention.tsx buildDashboardActions|Icons and business decisions remain coupled. Split presentation after locking order and severity.|1 low, dashboard sorting|
|P3-09|package.json and components/ui|Optional unused modules increase maintenance. Trace consumers before pruning.|1 low, build, visual and native checks|
