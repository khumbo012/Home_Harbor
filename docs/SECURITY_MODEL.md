# Security model and release gates
Source inspection only. Treat every remote policy as unverified. supabase/config.toml disables gateway JWT verification for all five handlers. Require independent identity, capability, internal secret or provider signature checks on every branch. Deny by default. Keep service credentials server-side. Verify previously flagged credential rotation.

## Policy test inventory
For each row run anonymous, owner A, owner B and privileged fixtures against select, insert, update, delete and relevant RPCs. Check returned rows and persisted effects. Test attempts to change owner or parent. Reconcile this inventory with deployed tables and grants first.

|Source relation or bucket|Local policy intent|Release assertion|
|---|---|---|
|user_portfolios|Self CRUD|No foreign writes or entitlement bypass through JSON|
|feedback, analytics_events|Self insert/read|No other access or sensitive payloads|
|tenant_requests|Owner read/update, service insertion after intake SQL|Immutable identity, no direct public creation or unauthorized status transition|
|intake_links, intake_limits|Service only|No client reads, direct RPCs or counter resets|
|repair_settings, repair_properties|Owner management|Cannot enable globally paused actions or reference foreign scope|
|repair_jobs, repair_outbox|Owner reads|Inspect projections for private tokens or provider payloads, restrict direct reads where needed|
|repair_events, repair_sms_choices, repair_integration_control|RLS enabled, privileged paths|No direct client access or forged worker actions|
|documents|First path segment is owner, CRUD|Reject foreign paths, bypass uploads and overwrites. Enforce byte limits server-side.|
|tenant-request-files, repair-photos|Owner prefix reads|Only validated service uploads. Deny arbitrary list and foreign access.|

## Submission boundary
```mermaid
sequenceDiagram
  participant T as Tenant
  participant E as Edge
  participant D as Database
  T->>E: Grant, key and form
  E->>D: Check scope and rate limits
  alt Inactive or wrong scope
    E-->>T: Generic unavailable
  else Valid
    E->>D: Recheck grant and commit once
    D-->>E: Scoped receipt
    E-->>T: Reference and private tracking
  end
```
Use high-entropy opaque grants with server-side digest lookup, atomic rotation, expiry and move-out revocation. Avoid raw tokens in logs, query strings, referrers, analytics or caches. Separate submission from tracking. No private contact prefill for a bearer without additional verification. Rate limit source, grant and owner. Validate real bytes and bound parsing before allocation.

## Document authorization
```mermaid
flowchart TD
  Request[Open file] --> Check{Session and parent authorized?}
  Check -->|No| Deny[Hide resource]
  Check -->|Yes| Ready{Ready and permitted?}
  Ready -->|No| Deny
  Ready -->|Yes| Sign[Sign exact private path briefly]
  Sign --> Download[No-store download]
```
Proposed uploads require reserved quota, randomized paths, signature and MIME agreement, and expiration cleanup. Restrict direct bucket writes before relying on quotas. Explicit sharing requires confirmation and expiry. Existing signed URLs may remain usable until expiry.

## Operations
Revalidate sessions on resume. Clear state and drafts on identity change. Require recent proof for export and deletion. Invalidate grants before purge, retry orphan cleanup, verify all buckets and auth removal. Log only correlation ID, action, outcome and opaque actor reference. Redact callback URLs and raw exceptions. Back up database and objects separately under restricted access. Restore into isolated infrastructure with outbound jobs disabled, reconcile counts and hashes, reapply deletion records and rerun policy tests before cutover. Agree on retention and recovery targets before beta.
