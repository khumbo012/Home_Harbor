# Trust boundaries
Rely on verified Supabase identity, RLS, owner-scoped paths and server capabilities. UI state and editable metadata grant no authority. Private repair and tenant URLs must never enter analytics. A keyed workspace remounts on owner changes. Validate upload limits and actual bytes server-side. Verify signed URL expiry, storage isolation and deletion in staging.

## Configuration by purpose
|Names|Purpose|
|---|---|
|VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY|Public project endpoint and publishable client key|
|VITE_PUBLIC_APP_URL, VITE_SUPPORT_EMAIL|Public links and support contact|
|VITE_REPAIR_AUTOMATION_PAUSED|Client display switch, server pause remains authoritative|
|SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY|Edge project access only|
|PUBLIC_APP_URL, ALLOW_LOCAL_DEVELOPMENT|Hosted link origin and local development switch|
|REPAIR_WORKER_SECRET|Worker authorization or Vault-backed check|
|TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER|Inactive provider credentials and sender|
|OPENAI_API_KEY, OPENAI_REPAIR_MODEL|Optional repair model credentials and model choice|

## Observability plan
Keep analytics opt-in. Removed property ID from link-copy telemetry. Track aggregate auth, sync conflict, upload and API failure counts by operation and status class, plus latency percentiles. Monitor worker backlog, failed jobs, bucket usage and any future AI usage and entitlement denials. Alert on persistent write failures or unexpected provider activity. Never include raw errors, filenames, IDs, tokens or addresses. No external monitoring connection was enabled.
