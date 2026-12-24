# Current interfaces
|Boundary|Request|Success and failure|
|---|---|---|
|data/portfolio|User ID, profile, data, onboarding flag and revision|Read one row. Write with matching updated_at or insert. Missing update or 23505 becomes conflict. Duplicate history can also cause 23505.|
|data/requests|Owner ID, or request ID and status|Descending created_at and id pages. Confirm returned status. Coordinated jobs use repair workflow.|
|tenant-intake|Owner copy/revoke/unit actions or FormData with x-intake-token and x-retry-key|Confirm submitted. hh_submit_once and receipt deduplicate. Tracking via hh_track. Preserve retry key.|
|data/documents|Owner, document ID, File or storage path|Unique upload path. Require owner prefix, 60-second signed URL and current session.|
|repair-api / repair-worker / repair-twilio|Owner or scoped commands, scheduler or provider credentials|Server checks decisions and versions. Use transactional events and exclusive outbox claims. Never retry ambiguous provider delivery blindly.|
|delete-account|Fresh credential proof for current identity|Clear account-local state after confirmation. Never persist proof credentials.|

The services facade preserves callers. Edge contracts and error handling still need hosted parity checks. See ../API_CONTRACTS.md for proposed extensions.
