# Home Harbor for iOS

Requires Node.js 22 or newer and Xcode 26 or newer.

The app identifier is `com.khumbo012.homeharbor`. Confirm this identifier before creating the App Store Connect record.

After web changes, run `npm run ios:sync`. Open Xcode with `npm run ios:open`, select an iPhone simulator and press Run. `npm run ios:run` builds, syncs and offers device selection.

For a physical iPhone, select your Apple development team under Signing & Capabilities, connect the phone, enable Developer Mode if requested and select it as the run destination.

## Release preparation

- Set the development team, version and build number in Xcode.
- Replace the generated app icon and splash assets with final branding.
- Test authentication, uploads, downloads, keyboard and safe-area behavior on a physical device.
- Configure a hosted public URL for tenant request links; a native app's localhost origin cannot be shared with tenants.
- Configure and test auth email redirects before relying on email links in the native app.
- Browser notifications do not provide native background push notifications.
- Complete privacy disclosures, support and privacy URLs, account deletion and reviewer access before submission.
- Archive a release in Xcode and upload to App Store Connect for TestFlight testing before App Store review.

The native app bundles `dist`; it does not require the development server. Supabase still requires an internet connection. Only publishable frontend credentials may be bundled.

## Batch 3: release gates

- Keep dispatch disabled. Use a separate staging project with the base schema, repair coordination and tenant intake installed. Apply `supabase/account-deletion.sql`, deploy `delete-account` with its shared modules and config, and set PUBLIC_APP_URL to the HTTPS web origin. The handler checks Supabase Auth and a recent password claim before using the verified owner's ID. Never ship the service key.
- Verify a disposable email/password account gets a password AMR claim on sign-in. Test wrong password, cancel, offline, partial file removal and retry. Create files in all three buckets, a request, repair, feedback and analytics; confirm deletion removes them and the login, preserves another owner, and invalidates shared links. Test stale sessions and outstanding signed upload links for orphan uploads before rollout. File deletion is not transactional; stop uploads before testing. Retry if removal is interrupted. No real customer accounts for review.
- Device: open Settings > Delete account. Verify keyboard, scrolling, password autofill, explicit confirmation and return to sign-in. Reject photo permissions and verify file selection still works. Test account creation, recovery, export and fresh sign-in. Verify opt-in on one account does not affect another.
- Set VITE_SUPPORT_EMAIL to a monitored address before building. Publish /support and /privacy on the web origin, verify signed-out access and email delivery, and supply the HTTPS URLs in App Store Connect. Review policy wording against actual vendor retention, backups, support process and geographic requirements. Do not submit without verified contact information.
- Archive and generate the Xcode privacy report including Capacitor and Cordova. Reconcile with PrivacyInfo.xcprivacy and App Store Connect: linked contact details, rent amounts, account IDs, user content, photos, support requests and optional product interactions. Reassess message content and processors before enabling automation. Check required-reason APIs in the shipped SDKs. No social login or tracking prompt is implemented.
- Confirm age rating, encryption/export answers, screenshots and review credentials in App Store Connect. Give reviewers a dedicated fictional portfolio and a separate disposable account for deletion. Explain that emergency dispatch and native push are not provided. Do not claim approval based on a local build.

If the terminal supplies a custom LD, prefix local xcodebuild checks with `env -u LD -u LDPLUSPLUS -u CC -u CXX -u LDFLAGS`. Building for a generic simulator does not verify installed simulator runtimes.

References: [Apple account deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/), [App privacy](https://developer.apple.com/app-store/app-privacy-details/), [Supabase user management](https://supabase.com/docs/guides/auth/managing-user-data).
