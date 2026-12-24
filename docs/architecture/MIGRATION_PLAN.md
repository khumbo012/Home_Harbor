# Controlled migration
1. Compare deployed schema and migration ledger against the repository. Inventory privileges, buckets, active links and triggers. Snapshot and restore into an isolated project. Never replay bootstrap scripts blindly.
2. The owner fixture models schema.sql, 202612010001 repair coordination, tenant-intake.sql, repair-integration-control.sql, account-deletion.sql, then 202612210001 owner foundation, 002 scoped intake and 003 portfolio history. Check prerequisites including private buckets. Rehearse import with rehearse-owner-import.sql and reconcile counts per owner.
3. New 202612210004_portfolio_shape.sql uses NOT VALID to avoid scanning existing rows. Check legacy objects and collection types before rollout. Even unrelated updates of invalid rows may be rejected. Resolve exceptions with the owner. Rehearse transaction rollback, old clients and concurrent changes.
4. After explicit production approval apply once, monitor constraint failures and compare saved records. Separately validate hh_portfolio_shape after cleanup. In a reviewed rollback remove only this constraint, preserve all rows and return to the prior app build. Never reverse history by overwriting newer records.

PGlite passed both test scripts. Hosted schema parity, actual storage policies and deployment history are unknown. No migration was applied remotely.

## Deployment update
The approved 202612210004_portfolio_shape.sql was applied as remote migration 20261221205721 portfolio_shape. Do not replay it. The compatibility query returned zero invalid rows before and after. The history trigger remained present. PostgreSQL convalidated is false by design until separate historical validation. Reconcile the remote ledger before using automated pushes.
