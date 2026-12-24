# API contracts
## Current interfaces
Supabase Auth handles session, password and recovery. services.ts calls PostgREST for user_portfolios, feedback, analytics_events, tenant_requests and repair_jobs, and Storage for documents. Edge handlers live under supabase/functions.

|Handler|Caller and input|Observed responsibility|
|---|---|---|
|tenant-intake|Owner bearer plus propertyId and copy/revoke, or x-intake-token plus multipart details and optional file|Return URL or revocation, validate submission and call intake_submit|
|repair-api|Owner or role capability, action, version and payload|Read role view or gate state changes behind server pause|
|repair-worker|Internal scheduler|Process eligible work and outbox only when enabled|
|repair-twilio|Signed provider callback|Handle voice and SMS responses|
|delete-account|Fresh authenticated owner|Coordinate storage and account removal|

## Proposed versioned commands
Logical operations below can share Edge handlers and SQL functions. Owner session required unless explicitly public or provider. Never trust supplied owner IDs. Return 200 or 201 with id, version and committed state, 202 with receipt for asynchronous work. List reads accept cursor and bounded page size, stable time plus ID ordering.

|Command|Input → result|Invariant|
|---|---|---|
|portfolio.create / archive|address, type, unit labels or property ID → property and usage|Lock entitlement, all units or none. Revoke affected grants on archive.|
|tenancy.save / lease.decide|unit, members, dates or lease, choice, terms, confirm flag → versioned record|No implicit occupancy changes|
|link.issue / rotate / revoke|tenancy, expected version → one-time secret or inactive state|Atomic rotation. Reissue if original secret unavailable.|
|intake.submit (public)|grant header, retry key, category, description, contact, access, availability, staged file IDs → reference and request grant|Bind all files to grant. Replay same receipt securely.|
|tracking.read / append (public)|request grant, optional update, availability or photo → filtered timeline|One request only. Resolution confirmation requires eligible state.|
|repair.record / transition|optional request, stage, evidence, version → repair and next action|Record manual evidence without dispatch|
|task.save / complete|scope, title, rule or occurrence, date, basis → occurrence and optional next ID|Lock occurrence, enforce uniqueness|
|equipment.save / replace / service|unit IDs, category, details or work, date, cost, linked occurrence → equipment and event|Atomic completion if selected|
|file.reserve / finalize / open / delete|target, type, bytes or document ID → reservation, metadata, temporary URL or deletion status|Recheck binding, bytes, role and quota|
|contact.save / alerts.read / preferences.save|trade and contact, alert IDs or channel settings → owner state|No external communication|
|billing.start / restore|approved SKU and interval → pending session|No entitlement until verified|
|billing.event (provider)|signed event ID and resource → receipt|Deduplicate and reconcile current provider state|
|export.start / status|recent proof or job ID → state and expiring download|Recheck identity before download|

Mutations use a random Idempotency-Key per logical operation and expected version for edits. Same key and changed body returns 409. Lookup by authenticated scope and key before retrying a lost response. Never expose a public receipt by reference number alone. Protect replayable grant responses with short-lived encrypted storage.

400 invalid input, 401 reauthenticate, 403 forbidden, 404 generic unavailable for invalid public grants or hidden records, 409 stale version or capacity, 413 too large, 415 unsupported content, 429 backoff, 503 temporary failure. Return safe code, field errors and correlation ID. Suppress raw SQL, provider errors and personal data.
