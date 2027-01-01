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

## Editing published articles (opt-in)

The public blog remains on the existing published-only view. To enable safe
editing, an administrator must first apply the additive schema using
`npm run blog:db -- revision-schema` from the repository root, with the dedicated
portfolio database's admin URL supplied privately as `BLOG_DATABASE_ADMIN_URL`.
This command does not seed, publish, or modify article rows. For a fresh database,
`init` also creates the revision table.

Grant the **existing dedicated CMS author** SELECT and INSERT only on
`public.portfolio_blog_revisions` (and USAGE on its identity sequence if required),
in addition to its existing post permissions. Do not grant UPDATE, DELETE,
TRUNCATE or ownership on history, or grant any history/table access to the
public published-view reader. Use the actual role names; verify role membership
and effective grants rather than assume the names below are literal:

```sql
GRANT SELECT, INSERT ON public.portfolio_blog_revisions TO cms_author;
GRANT USAGE ON SEQUENCE public.portfolio_blog_revisions_id_seq TO cms_author;
```

Check initialization, permissions and rollback on an isolated database while
`CMS_PUBLISHED_EDIT_READY=false`. Only enable this flag for an authorized,
tested deployment after the migration and grants are verified. Published
content remains locked when the flag is absent/false; draft creation and
publication continue to work. If a migration or grant is missing, the published
edit fails closed (no live change).

Open a published article, edit its textual fields, then **Review changes**.
The review shows only changed fields with the current and proposed values.
Published editor/review pages use a same-origin referrer policy so native
form submissions retain the exact Origin header (cross-origin referrers are
still suppressed). The existing exact Origin/host check is never relaxed.
A separate **Apply changes to live article** action is required; merely viewing
or reviewing a post does not write to the database. The review lasts 20 minutes
and is bound to that article, owner and exact baseline. A concurrent change
(including a restore to identical text) invalidates a pending review. Reload
and review again. No changes are written if the content is identical.

The update and exact prior-row-content snapshot commit together. Article
identity, slug, published_at, existing media and other metadata stay unchanged.
Revision history shows the most recent 50 changes. **Review restore** previews
the previous text; restoration also records the current text in history so
it can itself be reversed. There is no delete-history or unpublish action.
The existing attachment upload pipeline is still draft-only. Public readers
cannot query the private history. The public page reflects the new content on
a subsequent GET; catalogue, RSS and sitemap may use the existing 60-second
summary cache. Revisions do not reset publish dates or feed GUIDs.

Release gate: use a disposable portfolio DB and synthetic content (never live
articles) to exercise edit review, cancel, apply, repeat/stale/foreign review,
restore, rollback on a failed history insert or content update, media identity,
owner-only access, and no change to the published list/order/date. Verify the
public canonical, article body, catalogue, RSS and sitemap. Keep the flag off
until hosted acceptance and an approved database migration/grant window.
Before enabling, record and test the exact known-off Studio deployment, its
alias, and its database/role binding. The flag is read during process startup;
changing an environment setting alone does not change a deployed function.
For rollback, set the flag false for the intended target and deploy/promote
the verified flag-off build, or use Vercel Instant Rollback only if the
recorded known-off deployment is eligible (Hobby permits only the previous
production deployment and rollback disables automatic domain assignment).
Verify the active Studio alias actually points to the known-off build,
published editing and apply endpoints are disabled, and drafts, publishing
and revision history remain intact. Do not drop history or revert published
content by unpublishing: deployment rollback does not revert database edits.
Restore article text using the separately reviewed history workflow instead.
See https://vercel.com/docs/environment-variables/managing-environment-variables
and https://vercel.com/docs/instant-rollback.

Legacy admin-imported content is validated without trimming its stored
strings or imposing draft-only URL limits. Native browser line-ending
normalization preserves the exact bytes of unchanged text and code. Review and apply forms have a
bounded 3 MiB request limit; the signed review and both forward and reverse
comparison pages have explicit size caps. If an exceptional comparison
would exceed the hosted response limit, the review refuses it before any
write; make smaller edits. The draft form retains its existing limit.

**Local regression fixture:** create a new disposable PostgreSQL
database on a loopback high port with password authentication, then run `BLOG_REVISION_TEST_DATABASE_URL`
pointing to that database with `npm run test:revisions:db`. The script refuses a
non-loopback URL or a nonempty public schema. It creates synthetic content and distinct authenticated
fixture reader/author roles, so discard the fresh isolated cluster after the test.
Both apps run as their actual limited fixture roles; the admin creates schema and
checks invariants only. To also test the public
site, first run `npm run build` at repository root and set
`BLOG_REVISION_TEST_PUBLIC=true`. For the existing optional Chromium workflow,
build the CMS bundle, provide locally installed Playwright and a Chromium
binary, and set `BLOG_REVISION_TEST_BROWSER=true` (optionally
`CHROMIUM_PATH`). The browser test intercepts every request and only proxies
fixture Studio operations to the disposable loopback server.
