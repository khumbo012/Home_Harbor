# Latest run

See [December 23 screen and workflow results](QA_2026-12-23.md) for the latest run. Earlier results follow.

# Local verification
Node 24, TypeScript 5.9.3 application import graph, 50 Node tests, React render checks and two isolated PGlite suites passed. The render suite checks 20 nested routes and 5 panels in empty and populated states plus selected screens including Terms. Some assertions only verify content exists. No coverage percentage, browser or device parity inferred.

|Journey|End-to-end status|Available evidence|
|---|---|---|
|1 Registration and onboarding|Blocked|Onboarding render|
|2 Login and recovery|Blocked|Auth render, Chrome launch failed|
|3 Properties and units|Blocked|Property render and DB isolation|
|4 Tenant and lease|Blocked|Directory render|
|5 Submission link|Blocked|Grant SQL|
|6 Tenant request|Blocked|Intake and receipt tests|
|7 Assign repair|Blocked|Engine tests|
|8 Appointment|Blocked|Engine tests|
|9 Completion confirmation|Blocked|State tests|
|10 History|Blocked|Passport render|
|11 Recurring task|Blocked|Task options render|
|12 Complete and advance|Blocked|Scheduling tests|
|13 Equipment|Blocked|Asset panel render|
|14 Service|Blocked|Service panel render|
|15 Document lifecycle|Blocked|Storage fixture only|
|16 Lease decision|Blocked|Schedule and history checks|
|17 Revoke access|Blocked|Scoped intake SQL|
|18 Network recovery|Blocked|Queue tests|
|19 Paid restrictions|Not implemented|Provisional billing UI|
|20 Sign-out and deletion|Blocked|Synthetic isolation and deletion tests|

Vite listen returned EPERM and Chrome closed on launch. Auth and operations browser suites could not start. Recheck 320, 393, landscape and desktop with isolated fixtures. No real messages, customer writes or paid calls. Native sync passed in a temporary copy. Simulator package resolution and compiler cache permissions blocked the build.

## December 23 follow-up
The 50 Node checks, application type check, render and command assertions, both isolated SQL suites and Vite build passed. New tests cover property units, tenant association, document attachment retention and immutable edits. saveRecord now handles five record kinds outside OwnerWorkspace.

Run node tests/screen-run.mjs after building with Playwright, Chrome and WebKit installed. It bundles synthetic services and checks the original 49 states from docs/ui-review/HomeHarbor-QA.md. Network access is blocked in the fixture. This covers component text and selected interactions, including retry and onboarding. It does not test hosted authentication, persistent storage, or native Capacitor behavior.

Browser execution blocked during launch. Chrome closed and the Playwright WebKit runtime was absent. CoreSimulator refused the device query. All 49 states remain unverified on both platforms for this build. The 20 journey statuses above still apply. The production storage audit found zero unlinked documents older than 24 hours. No deletion occurred. Continuous monitoring, upload reconciliation and hosted tests remain open.
