# MPlace Videos 2.0

Private editorial web app. **Preview only. Not cleared for launch or personal data.** MPlace Videos is the publisher. It is independent of Sharjah English School and other educational institutions.

## Design and navigation

The double-play mark and vermilion optical print identify the private screening room. Archivo carries the controls and Newsreader carries release titles. Both fonts ship locally. The opening release is chronological. Search matches titles, descriptions, categories and collection credits within the authorised catalogue. Recommendations prioritise the current category. No behavioural profiles or public engagement counts are needed.

- [YouTube discovery guidance](https://support.google.com/youtube/answer/141805) informed the use of accurate titles, thumbnails and relevant search metadata.
- [W3C media players](https://www.w3.org/WAI/media/av/player/) informed the use of native controls, keyboard focus, playback speed and HLS captions where supplied. Validate with assistive technology and captioned assets before launch.
- [Bunny CDN basic authentication](https://docs.bunny.net/cdn/security/token-authentication/basic) defines the origin signature. Signed origin URLs stay on the server.

## Provision an isolated test environment

1. Use Node 24, run `npm ci`, copy .env.example to .env.local and configure separate preview services. Never use production records to test. Run `npm run dev:full` for Vite and Express. Use HTTPS for the Secure playback cookie outside localhost.
2. Use a dedicated Firebase project or identity tenant. Disable end-user signup at the provider, anonymous login and unwanted providers. If the existing shared MPlace ID configuration cannot do this, use a separate project. Check a direct signup request is denied. Provide email/password identities privately with the Admin SDK or console. Require secure administrator authentication and investigate MFA before launch. The browser retains the existing shared project defaults unless overridden. Set FIREBASE_PROJECT_ID and VITE_FIREBASE_PROJECT_ID to the same project. Only server-side EDITOR_UIDS (comma-separated Firebase UIDs) grants studio access. No matching UID means no access even with a valid token. Remove compromised UIDs from the app immediately, revoke Firebase sessions and redeploy for editor changes. Provider revocation alone may leave an ID token valid until expiry.
3. Use a dedicated Supabase project. Have its owner review and run [006_private.sql](supabase/006_private.sql) once in staging. **It revokes all public-schema table and function access for browser roles and blocks legacy videos storage. Do not run on a shared or production project without impact review.** The earlier scripts are historical and must not be replayed. Verify actual grants, inherited roles, functions, views, RLS, Realtime, storage buckets, signed links and backups separately. The new table starts empty. Keep SUPABASE_SERVICE_ROLE_KEY server-only. No public catalogue or fallback content is imported.
4. Use an isolated Bunny Stream library and pull zone. Turn on CDN basic token authentication with no IP binding. Disable public embeds, downloads, alternate origins and legacy domains. Ensure unsigned playlists, thumbnails, renditions, segments, captions and original files return denial. Configure the Stream API key, host, library ID and CDN token key, then set PRIVATE_STREAM_ENABLED=true only after these checks. Upload and proxying otherwise fail closed. Use relative HLS manifests. Test range requests, codecs, caption paths and Vercel streaming limits. No webhook can publish. Studio polls on **Check processing** and requires Bunny status 4. It never falls back to public media.
5. Keep Vercel preview authentication enabled. Verify an anonymous visit cannot read the app. Sign in with a provisioned administrator and use Studio → Viewers to allow Firebase UIDs, Groups to manage membership and Collections to assign a public-facing credit, initials and description. Test with two disjoint groups. Changes apply to existing releases. Reconfirm consent before expanding any group.

## Editorial operations

A viewer sends metadata and declarations through Submit. Transfer the video privately through a separately approved secure channel. Never enter identity documents in the form. The Queue records delivery, draft, changes, rejection and manual review. Save metadata edits before approving. Check content, language, privacy, copyright, consent including guardians, and the entire soundtrack for instrumental music. Keep evidence in a controlled consent register and enter its reference. Edit or mute unsuitable material off-platform and review the final recording again.

The Library holds approved, published and archived titles. Upload only the reviewed file. Check processing, play it, select the credit and group, confirm permission and explicitly publish. Unpublish or archive immediately for safety or withdrawal requests. Returning to review detaches the old asset. Delete detached or expired assets via the provider under the retention policy. Use Reports for private moderation and History for event records. Collections have no credentials or account privileges.

## Verification

- `npm run lint`, `npm run build`, `npm test` for static checks, workflow, authentication denial, catalogue isolation, direct media paths, revoked endpoints and administrator-only actions.
- `npm run test:browser` requires ffmpeg and Chromium (set CHROMIUM if needed). The built app uses Express with test-only identity, storage and local HLS fixtures. It checks login, home, search, collection index/detail, watch, Blinks, standards, reporting, requests and seven studio tabs at 1366, 820 and 390 pixels. It plays video, submits requests and reports and starts reviews. Test fixtures are not part of the app or a substitute for integration testing.
- Before launch repeat with real staging credentials, Bunny upload/encoding, native Safari and Android playback, quality, speed, captions, fullscreen, moderation, audience changes and direct access after revocation. Verify Vercel rewrites and non-cacheable responses. Check denied access at the provider as well as the app.

## Release blockers

No hosted migration, identity-provider changes, legacy asset cleanup or production cutover is implied by this branch. Old deployments, Android TV clients, exposed CDN URLs, Cloudinary assets, service workers and previously saved media require separate retirement or containment. Updating browsers retire MPlace caches. Copies already held by users cannot be recalled. Hiding download controls cannot prevent recording.

The small-community storage model uses one versioned JSON document and conditional writes. Conflicts require refresh. Reads include a database check per segment. Load-test and normalise before growth. Add request limits, monitoring, upload cleanup, incident handling, tamper-resistant log export, retention and erasure procedures, consent renewal and a contact method for people without accounts. Initials are the current collection avatar format. No automatic moderation or audio separation is provided.

Obtain qualified UAE regulatory and legal confirmation on media licensing, child digital safety, copyright, guardian consent, privacy notices, processing locations and cross-border transfers before using real submissions. Private access does not establish an exemption. Do not launch until all controls and operating procedures are verified.
