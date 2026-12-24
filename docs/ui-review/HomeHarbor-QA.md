# Home Harbor QA · December 21, 2026

Cumulative checks on the local build connected to live Supabase. A live check covers only the behavior listed. All 49 layouts also received sample-data overflow checks.

Live check 27 | Partial 13 | Blocked 6 | Render only 3

The tenant-intake function is active. Local OPTIONS returned 403. The configured public /request/ route returned 404. QA intake used the database functions directly. The owner resolved the request through the UI and the tracking function reflected that change. Repair automation stayed paused.

| # | Screen | Coverage | Evidence or gap |
|---|---|---|---|
| 1 | Billing | Partial | Usage loads. Provider disconnected. |
| 2 | Cancellation | Partial | Cancellation disabled without subscription. |
| 3 | Pricing | Partial | Annual prices displayed. No checkout. |
| 4 | Unit limit | Partial | Comparison opened. Hard limit was not triggered. |
| 5 | All clear | Live check | All clear with upcoming tasks and no overdue decisions. |
| 6 | Today | Live check | Dashboard synced and showed linked records after reload. |
| 7 | Activate link | Blocked | Activation opened. Local origin rejected at preflight. |
| 8 | Add property | Render only | First-property wizard not replayed on the established account. |
| 9 | Add tenant | Partial | Added QA resident from dashboard. First-run wizard untested. |
| 10 | Create account | Partial | Password guidance updated during entry. No signup submitted. |
| 11 | First dashboard | Live check | Setup progress changed after adding task and tenant. |
| 12 | Link ready | Blocked | No successful browser link generation. |
| 13 | Sign in | Live check | User signed in. Authenticated reload retained portfolio. |
| 14 | Welcome | Live check | Welcome opened signup and sign-in. |
| 15 | Complete task | Live check | QA completion synced. One next occurrence persisted after reload. |
| 16 | Contractors | Partial | Empty directory and filters visible. No contractor saved. |
| 17 | Manage link | Blocked | Management screen opened. Copy returned an error. |
| 18 | More | Live check | More menu opened live portfolio sections. |
| 19 | Notifications | Live check | Unread alerts displayed and preferences opened. |
| 20 | Preferences | Partial | Categories visible. Delivery settings unchanged. |
| 21 | Quick actions | Live check | Quick action sheet opened and dismissed. |
| 22 | Settings | Live check | Settings opened preferences and billing. |
| 23 | Passport | Live check | Property showed QA tenant and upcoming inspection. |
| 24 | Portfolio | Live check | Portfolio opened the saved property. |
| 25 | Add equipment | Live check | QA pump saved and reloaded. |
| 26 | Equipment detail | Live check | Equipment opened its linked task and manual. |
| 27 | Equipment | Live check | Equipment list showed one saved item. |
| 28 | History | Live check | Service filter returned the new QA entry. |
| 29 | Invoice | Partial | Document details opened with metadata only. PDF preview untested. |
| 30 | Library | Live check | Library opened the saved manual. |
| 31 | Record service | Live check | Test service entry synced to property history. |
| 32 | Upload | Partial | Metadata synced. Binary transfer untested. |
| 33 | Empty repairs | Live check | Empty inbox displayed repair and sharing options. |
| 34 | Link unavailable | Partial | Missing link showed recovery guidance locally. Hosted route returned 404. |
| 35 | Offline | Render only | No live network interruption induced. |
| 36 | Submission failed | Render only | Failed request retry screen only rendered. Database retry checked separately. |
| 37 | Inbox | Live check | QA request appeared and moved to resolved filter after reload. |
| 38 | Journey | Partial | Manual status changes persisted. Automated coordination paused. |
| 39 | New task | Live check | Linked QA inspection saved from a template. |
| 40 | Task detail | Live check | Task detail navigated to linked equipment. |
| 41 | Tasks | Live check | Upcoming and completed lists persisted after reload. |
| 42 | Templates | Live check | Template populated category and recurrence. |
| 43 | Confirmation | Blocked | Database receipt verified. Browser confirmation blocked. |
| 44 | Request | Blocked | Public request route returned 404. QA submission used database functions. |
| 45 | Tracking | Blocked | Database status matched resolved. Public tracking page blocked. |
| 46 | Directory | Live check | Directory showed saved resident and expiring lease. |
| 47 | Lease | Live check | Lease detail showed the QA expiration date. |
| 48 | Renewal | Partial | Keyboard selection revealed renewal fields. A click selected Lease ending instead. Changes discarded. |
| 49 | Tenant | Live check | Profile opened lease and maintenance controls. |
