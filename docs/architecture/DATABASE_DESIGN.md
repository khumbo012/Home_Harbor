# Data ownership
user_portfolios is the authoritative profile and portfolio JSON per authenticated user. updated_at protects concurrent writes. Property and tenant IDs are scoped to this owner. Tenant requests and intake_links are separate relational records. Repair jobs, events, settings, SMS choices, properties and outbox belong to the coordination engine. Documents and tenant attachments use separate private buckets.

hh_accounts, hh_properties, hh_units, hh_history and hh_files provide a foundation for durable ownership. Do not treat the imported records as a second writable portfolio. Preserve original IDs by owner during import. Reconcile ambiguous units before switching reads. hh_intake_receipts handles duplicate submissions. The history trigger protects completed occurrences and prior lease terms. The shape migration checks collection containers only.

Existing indexes cover owner/date and owner/status, due jobs, pending outbox, scoped history and file expiry. Measure EXPLAIN ANALYZE on representative staging data before adding indexes. The owner's JSON read and full rewrite remain the principal scaling constraint.
