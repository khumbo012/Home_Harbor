# Routine repair coordination

## Implemented locally

Property timezone, owner SMS number and entry instructions are stored in `repair_properties`. Ranked vendor lists are stored per property/trade. Approval snapshots the vendor list and property settings so edits cannot silently change an active dispatch.

Tenant requests can include exact availability and explicit automatic-booking consent. Old requests are not opted in. Urgent requests cannot be automatically dispatched. The owner approves a trade from the tenant request drawer. Property overview contains vendor preferences.

`repair-api` authenticates owners or validates random tenant/vendor/cancellation capability links. Vendor links become invalid after release or the 48-hour offer deadline, even before the worker runs. Public responses omit other parties' capability tokens. Completion uploads use scoped, short-lived signed upload URLs and require an uploaded image before completion can be committed.

The shared state machine implements dispatch, scheduling, cancellation acknowledgment, rebooking, proposals, tenant confirmation and callbacks. State/version checks, incoming event IDs and outbox inserts commit together under a Postgres row lock. Browser clocks do not drive automation. Each worker invocation processes up to 100 due jobs and 30 messages; monitor backlog and increase throughput before larger release.

## Activate in Supabase

1. Apply the existing `supabase/schema.sql` if this is a new database, then apply `supabase/migrations/202612010001_repair_coordination.sql` once and `supabase/repair-runtime-setup.sql` in the SQL Editor (or through your established migrations workflow). Do not run a blind `db push` against an unbaselined existing database.
2. Deploy `repair-api`, `repair-worker` and `repair-twilio` using `supabase functions deploy <function-name>`. `supabase/config.toml` disables gateway JWT checks because these endpoints perform their own owner, capability, worker-secret or Twilio-signature checks.
3. Configure the server secrets listed in `supabase/repair-secrets.example`. The worker secret is generated within Vault by the runtime setup SQL; its verification function is executable only by the service role. Never add Twilio, OpenAI or service-role secrets to the frontend or source control.
4. Publish the web app at `PUBLIC_APP_URL` and set the frontend `VITE_PUBLIC_APP_URL` to that same address before building the iOS app. Configure the host to rewrite `/repair/*` and `/request/*` to `index.html`. Magic links need this hosted web version even when the owner uses the native iPhone app.
5. In Twilio, set the SMS incoming-message webhook to `https://PROJECT.supabase.co/functions/v1/repair-twilio`, method POST. Voice Gather URLs are generated automatically. The function verifies the exact configured public URL and Twilio request signature. Do not add trailing slashes or proxy URL rewrites. Use an SMS/voice-capable Twilio number with the appropriate sending setup for your destination countries.
6. In Supabase Vault, save `project_url` (the Supabase URL); the runtime setup already creates `repair_worker_secret`. Run `supabase/repair-schedule.sql`. The one-minute cron continues when the app is closed. The fallback call is due at 4 minutes and normally executes within the following minute; the owner SMS is due at 10 minutes. Monitor scheduler health rather than promising hard real-time delivery.
7. Configure ranked vendors, timezone and owner contact from Property → Overview → Vendor preferences. Submit a fresh routine request with windows and consent, then approve dispatch from the owner drawer.
8. Run `npm run ios:sync` to bundle the updated React app in Xcode.

## Verification

The repair frontend separates MVVM responsibilities: `RepairPortal.tsx` and `RepairOwnerPanel.tsx` render the views; `useRepairPortalViewModel`, `useRepairOwnerViewModel` and `useRepairSettingsViewModel` own loading, form actions, display state and error handling. `repairRepository.ts` handles cloud persistence and signed photo uploads, with typed contracts in `models.ts`. Form serialization lives in `forms.ts`. The owner view model's 15-second interval refreshes display data only. Booking validation, dispatch deadlines, reminders and closure timers remain authoritative in the backend state machine and worker.

`npm run test:repairs` tests the deterministic workflow with a simulated clock, including deadline boundaries. Check server types with `deno check --config supabase/functions/deno.json supabase/functions/repair-api/index.ts supabase/functions/repair-worker/index.ts supabase/functions/repair-twilio/index.ts`.

Before a live pilot, use real test phones to verify one full dispatch, ambiguous SMS choices, reassignment/revoked access, immediate cancellation + voice keypress, replacement times, signed photo upload, completion and callback dispute. Inspect `repair_jobs`, `repair_events`, `repair_outbox`, Edge Function logs and cron execution history. End-to-end provider delivery and database deployment are not validated by local state-machine tests.

## Delivery and owner intervention

Outbox entries are claimed atomically. Interrupted or failed provider calls become `unknown` rather than being blindly retried: Twilio may already have accepted the SMS/call. The owner drawer flags unknown/failed notifications. Check the provider logs before manually requeuing a message; duplicated urgent calls are undesirable. Provider acceptance is not proof a handset received the SMS. Cancellation acknowledgment requires an explicit button, reply or voice keypress; viewing a link does nothing.

An exhausted vendor list, unresolved 12-hour proposal, 48-hour rebooking silence, or callback fee dispute sends owner SMS and pauses automation. V1 owner intervention is direct contact; there is no hidden automatic resolution of these disputes. Native push, payments, invoices, spending caps, charges and marketplaces are excluded.

The existing public tenant-intake links and anonymous attachment-upload policy predate this feature. Their abuse controls and tokenized/revocable intake links still need hardening before unrestricted public launch. Repair capability links are bearer secrets: do not put them in analytics or third-party resources. Existing page analytics should not record public repair URLs.
