# Portfolio Blog Studio
Separate Vercel Express project, root directory `cms`. Keep the public blog
at `reymartmilitante.dev/blog`; only the private editor uses
`https://blog.reymartmilitante.dev`. Build with `npm run build` on Node 24.

## Production setup
1. Create a Vercel project pointing to this repository, root `cms`. Use the
   Express framework. Do not change the existing portfolio project's settings.
2. After approval, register an owner-only GitHub OAuth App with homepage
   `https://blog.reymartmilitante.dev` and callback
   `https://blog.reymartmilitante.dev/auth/callback`. The editor asks for no
   additional API scopes and checks the account's immutable numeric ID.
3. Configure the variables in `.env.example` as Production only. Use a
   cryptographically generated session secret of at least 32 bytes. Create a
   separate, non-admin PostgreSQL login with USAGE on schema public, SELECT,
   INSERT and UPDATE on `portfolio_blog_posts` only, and no DELETE or DDL.
   Copy only the author's URL into the CMS; never replace the public website's
   published-view reader. Never put secrets or author credentials in Git.
4. Connect the private portfolio-blog-media Blob store to the CMS's Production
   environment using Vercel workload identity, without a static token.
5. Attach the editor subdomain to the CMS project. Sign in as the allowlisted
   owner and verify a different account cannot access drafts. Validate creating,
   saving, direct uploading, previewing publicly after a controlled publish, and
   preserving the three original public URLs.
6. Keep `CMS_PUBLIC_MEDIA_READY=false` until PR #16 has been released and
   validated with a protected-hosted image and silent MP4, including Safari
   playback and seeking. While false, the CMS can save and attach media but
   refuses to publish drafts with attachments.

All authoring POSTs require an exact same-origin browser request. The session
cookie is host-only, HTTP-only and Secure. Upload URLs are short-lived,
write-only and scoped to a single draft path. Stored files are private until
they belong to a published post. Validate the CMS under a separate test database
and store before using the production authoring credential.

## Private media upload troubleshooting and release gate

- The locked Blob SDK (3.0.0) uses the control-plane URL
  `https://vercel.com/api/blob/` for a direct PUT, and subpaths for multipart
  uploads. The CMS permits that **path** in its connect-src policy, not the entire
  origin. The browser's CSP matching does not constrain the path after an HTTP
  redirect; hosted acceptance must verify the actual signed request and
  redirect behavior. Do not add a wildcard or disable CSP, or log signed URLs.
- Preparation (which includes signing and, for multipart, initial setup),
  transfer and attachment have independent deadlines. The Cancel button aborts
  the request where supported and prevents late callbacks from attaching.
  In Blob SDK 3.0.0 the signing fetch does not receive the public abortSignal;
  cancellation ends the editor wait immediately and fences its late completion.
  The same abortSignal reaches the SDK's eventual transfer; it cannot save an
  attachment after cancellation. No raw provider error, URL, or token is shown.
- Retry retains the same file, label and randomized pathname. First it checks
  whether that object is already attached or can be attached, and uploads again
  only when the CMS confirms that Blob reports it missing. The signed write
  remains non-overwriting, and the SQL mutation remains atomic and idempotent
  for the exact attachment ID and details. A cancelled or interrupted transfer
  can leave an unattached object; do not delete anything automatically. Check
  attachment state before choosing another file, especially after a reload.
- Run `npm test` and `npm run build` in `cms`. Optional isolated Chromium
  fixture: with Playwright and Chromium installed locally, run
  `node scripts/media-browser-check.mjs` (set CHROMIUM_PATH if using an existing
  Chromium binary). It intercepts every request; no real token, provider upload,
  login or database is needed. It checks the original CSP denial versus the
  path-scoped fix, actual bundled SDK and editor interaction, and cancellation.

For hosted acceptance, use a protected Preview connected to a separate test DB and private
Blob store with the narrowly scoped author workflow. Keep Production
`CMS_PUBLIC_MEDIA_READY=false`. On Preview, check an unauthenticated/alternate
account cannot sign or attach, a supported PNG with alt text and a small
silent MP4 with transcript can be uploaded, previewed, and retried without
creating duplicate rows, and invalid type/size/path/label or expired URLs fail
closed. Confirm signed PUT starts at the exact documented path, does not redirect
elsewhere, and uses the private store; record only status/path class, not URL queries
or tokens. Until media delivery is ready the publish review and POST must refuse
the media draft, which must stay absent from public archive, RSS, sitemap and
media routes. In the protected test environment only, validate the public gate
with a controlled publish: image response/alt text, MP4 playback and seeking
(including Safari and range responses), public canonical/metadata, and unknown
or still-private media rejected. Review evidence before any separate
authorization for the Production flag. Never use today's actual drafts as test fixtures.
