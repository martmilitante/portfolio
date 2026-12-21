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
