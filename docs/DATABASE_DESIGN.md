# Database design
Proposed logical model. Names below describe target relations, not applied DDL. Reuse repair_jobs and tenant_requests through adapters where possible.

```mermaid
erDiagram
  ACCOUNT ||--o{ PROPERTY : owns
  PROPERTY ||--|{ UNIT : contains
  UNIT ||--o{ TENANCY : hosts
  TENANCY ||--|{ OCCUPANT : includes
  TENANT ||--o{ OCCUPANT : joins
  TENANCY ||--o{ LEASE : records
  LEASE ||--o{ DECISION : retains
  TENANCY ||--o{ LINK : scopes
  LINK ||--o{ REQUEST : receives
  REQUEST o|--o| REPAIR : becomes
  REPAIR ||--o{ VISIT : logs
  PROPERTY ||--o{ EQUIPMENT : contains
  EQUIPMENT ||--o{ SERVICE : receives
  SCHEDULE o|--o{ OCCURRENCE : generates
```

All private rows carry account_id, UUID id, timestamps and version for mutable records. Account references auth.users through unique owner_id. Composite foreign keys (account_id, property_id, id) stop cross-property joins. Scope all indexes by account unless globally unique. Archive via archived_at and restrict parent deletion by default.

|Relations|Constraints and lifecycle|Lookup|
|---|---|---|
|accounts, properties, units|IANA zone, property type, address, private photo. Unique active unit label per property. Single homes get one unit.|owner, property and active flag|
|tenants, tenancies, occupants|Dated occupancy with optional end ≥ start. Unique member per tenancy. Prevent overlapping active households if approved. Close membership on move-out.|unit and date range, tenant|
|leases, renewal_decisions|Nullable dates, nonnegative rent in minor units with currency, optional document, predecessor lease. Append decisions with actor and explicit status confirmation.|end date, tenancy|
|intake_links, tracking_grants, receipts|Tenancy determines unit. Unique digest, expiry and revocation. Tracking references one request. Unique scope, operation and key with payload fingerprint.|digest, expiry|
|tenant_requests, repairs, repair_events|Optional unique request on repair. Preserve original report, entry permission and source. Unique event sequence per repair.|property, status, created time|
|contractors, estimates, visits, payments|Private contacts with trade. Record amount, currency, evidence, actor and date separately. Visit ends after start. Archive contacts with references intact.|trade, repair, scheduled start|
|templates, tasks, schedules, occurrences|Versioned suggestions copied on save. Positive interval, unit, anchor, zone and basis. One-off has null schedule. Unique series and ordinal plus single open successor.|status, due date|
|equipment, equipment_units, services|Many units in same property via unique pairs. Optional identifiers and dates. Replacement points to predecessor. Service references completed work and optional contractor, occurrence and repair.|category, unit, service date|
|documents, attachments, upload_reservations|Unique private path, verified size, type, optional expiry. Use typed join tables per target with real foreign keys. Staged → ready → deleting → removed.|property, category, expiry|
|history_events, audit_events|Unique source event per property projection. Store source reference and minimal summary. Separate restricted security audit from owner history.|property and time, actor and time|
|notifications, preferences|Unique recipient, source event, channel and reminder window. Nullable read_at. One preference set per owner with quiet hours.|unread and delivery time|
|plans, subscriptions, provider_events, usage|Versioned plan limits. Unique external subscription and provider event IDs. One current entitlement per account. Lock usage row for unit and byte reservations.|account, period end, reservation expiry|
|exports|Requested, processing, ready, expired or failed. Short-lived private object and requesting identity.|owner and expiration|

Archive preserves history and removes active selectors. Purging a document removes bytes and sensitive metadata while retaining a minimal removal event. Account deletion is a separate privileged purge with retries, dependent object inventory and approved retention exceptions. Reconcile usage against active units and verified bytes daily.
