# Business rules for approval
## Rental records
Count active units including vacancies. A single property can have multiple units. Archiving closes new intake while preserving records. Require explicit resolution of open work before archive. New tenants never inherit previous access. Record contractual rent only. Lease reminders are informational. A renewal decision appends history, creates a successor term only when confirmed and never sends notice.

## Repairs
```mermaid
stateDiagram-v2
  [*] --> Reported
  Reported --> Reviewed
  Reviewed --> Assigned
  Assigned --> Scheduled
  Scheduled --> Resolving
  Reviewed --> Resolving
  Resolving --> Resolved
  Resolved --> Reviewed : Reopened
```
Owner reports can omit tenant intake. Require dated evidence for a recorded visit and completed work. A contractor selection proves neither outreach nor acceptance. Estimates, invoices and confirmed payments are independent. Show only substantiated steps and retain revisions. Urgent language directs users to appropriate emergency help. No monitoring promise.

## Task recurrence
```mermaid
flowchart TD
  Save[Confirm completion] --> Lock{Already completed?}
  Lock -->|Yes| Prior[Return prior result]
  Lock -->|No| Log[Record occurrence]
  Log --> Rule{Repeat basis}
  Rule -->|None| End[Commit]
  Rule -->|Completion| Actual[Advance completion date]
  Rule -->|Schedule| Anchor[Advance original due date]
  Actual --> Next[Insert unique successor]
  Anchor --> Next
  Next --> End
```
One transaction includes history. Use property-local dates, preserve original day for monthly rules, clamp short months and restore the anchor in longer months. Proposed late policy advances to first future scheduled date and records skipped intervals without false completions. Require an anchor for recurrence. Reject future completion dates. Resolve nonexistent reminder times forward and repeated times once. Templates require confirmation. Reminders never imply appointments.

## Records and alerts
Allow unknown equipment attributes. Link shared systems only within one property. Retain prior equipment and service dates after replacement. Passport projects recorded events only. Validate files before publishing metadata. No AI scanning for extraction. In-app alerts respect preferences and deduplicate by event and window. Delay quiet-hour delivery to the next allowed local time. Reading changes only read_at. Hide unavailable channels or clearly disable them.

## Commercial proposal
Assume decimal storage units pending approval.

|Plan|Units|Storage|Monthly|Annual|
|---|---:|---:|---:|---:|
|Free|1|100 MB|$0|$0|
|Plus|5|2 GB|$9.99|$99|
|Portfolio|20|10 GB|$19.99|$199|

```mermaid
stateDiagram-v2
  Free --> Pending
  Pending --> Active : Verified purchase
  Pending --> Free : Initial purchase fails
  Active --> Active : Verified plan change
  Active --> Ending : Cancel renewal
  Active --> PastDue : Payment failure
  PastDue --> Active : Recovered
  Ending --> Active : Restored
  Ending --> Free : Confirmed expiry
  PastDue --> Free : Confirmed expiry
```
Preserve previous entitlement during pending changes. Reconcile signed provider events, including delayed, duplicate and out-of-order events. Never retain card data. Proposed downgrade preserves access, export and existing operations, pausing only net-new units and excess uploads after confirmed expiry. Decide tenant evidence storage allowance and grace period first. Do not enforce restrictions before approval.
