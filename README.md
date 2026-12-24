# Reymart Militante Portfolio

A personal portfolio built with Next.js, TypeScript, Tailwind CSS, and Framer Motion.

## Local Setup

### Prerequisites

- **Node.js**: Use 24.x (matches the hosted runtime; dependency engine requirements apply) ([Download](https://nodejs.org/))
- **npm**: Included with Node.js
- **Git**: For version control ([Download](https://git-scm.com/))

Verify your installations:

```bash
node --version
npm --version
git --version
```

### Installation

Clone the repository and install dependencies:

```bash
git clone <repository-url>
cd portfolio
npm install
```

You can also use `pnpm install` or `yarn install` if preferred.

### Development

Start the development server:

```bash
npm run dev
```

The application runs at [http://localhost:3001](http://localhost:3001).

### Production

Build and start the production application:

```bash
npm run build
npm start
```

Run the linter with:

```bash
npm run lint
```

After a production build, verify rendered public pages, canonical/social metadata, sitemap, RSS, article structured data, and unknown article 404s:

```bash
npm run verify:seo
```

The check starts a local production server using bundled article fixtures, not the published blog database.

## Project Structure

```text
portfolio/
├── app/                 # Next.js app directory and page sections
├── components/         # Shared UI components
├── lib/                 # Utility functions
├── public/              # Static assets
├── package.json         # Dependencies and scripts
├── tailwind.config.js   # Tailwind CSS configuration
├── tsconfig.json        # TypeScript configuration
└── next.config.js       # Next.js configuration
```

## Technology Stack

- [Next.js 16](https://nextjs.org/)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Radix UI](https://www.radix-ui.com/)
- [Framer Motion](https://www.framer.com/motion/)
- [Lucide React](https://lucide.dev/)
- [next-themes](https://github.com/pacocoursey/next-themes)
- [Vercel Analytics](https://vercel.com/analytics)

## Environment Variables

The contact form sends through a server-side route using [EmailJS](https://www.emailjs.com/). From the project root, copy `.env.local.example` to `.env.local` and replace the placeholder values:

```env
EMAILJS_SERVICE_ID=your_emailjs_service_id
EMAILJS_TEMPLATE_ID=your_emailjs_template_id
EMAILJS_PUBLIC_KEY=your_emailjs_public_key
EMAILJS_PRIVATE_KEY=your_emailjs_private_key
```

PowerShell:

```powershell
Copy-Item .env.local.example .env.local
```

Configure the EmailJS template to deliver messages to `martmorbos@gmail.com`. The template receives these variables:

- `from_name`
- `from_email`
- `company`
- `message`
- `to_email`

Set the EmailJS template recipient to `{{to_email}}`; the server always supplies `martmorbos@gmail.com` and does not accept a recipient from the browser.

Restart the development server after changing environment variables. The private key is required when EmailJS API strict mode is enabled. Add it only to local/Vercel server environment variables; never expose it with `NEXT_PUBLIC_` or include it in client code.

## Troubleshooting

If port `3001` is already in use, start the development server on another port:

```bash
npm run dev -- -p 3002
```

If dependencies need to be reinstalled:

```bash
rm -rf node_modules package-lock.json
npm install
```

On Windows PowerShell, remove the dependencies with:

```powershell
Remove-Item -Recurse -Force node_modules
Remove-Item package-lock.json
npm install
```

To clear the Next.js build cache:

```bash
rm -rf .next
npm run build
```

## Deployment

This project is optimized for deployment on [Vercel](https://vercel.com/):

1. Push the repository to GitHub.
2. Import the repository into Vercel.
3. Confirm the project settings.
4. Deploy the application.

See the [Next.js deployment documentation](https://nextjs.org/docs/deployment) for additional details.

## Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)

## Tech blog and discovery

Published articles are rendered as public server-generated HTML from `lib/posts.ts` and the configured read-only blog database. Add an
original, reviewed post with its own slug, description, author-visible byline,
topic, date and helpful references. Preview drafts privately; do not add drafts
to the public index, RSS feed or sitemap. The production sitemap is
`https://reymartmilitante.dev/sitemap.xml` and the feed is `/feed.xml`.
Production search discovery and indexing are not guaranteed by metadata.

### Monetization

The article footer supports an optional, clearly labeled first-party sponsor.
For an approved sponsor, set `BLOG_SPONSOR_NAME` and `BLOG_SPONSOR_URL` to the
approved name and HTTPS landing page, then rebuild. If unset, there is no ad
or empty slot. This placement does not load any third-party tracking script.

For Google AdSense, verify site ownership in the owner's publisher account,
obtain site approval, and configure the required consent setup before enabling
network tags. The existing `public/ads.txt` contains the publisher’s authorized Google seller line for verification; keep it intact and confirm the public URL remains reachable. The current application does not load Google ad tags. Do not enable Auto ads or other network tags until Google approval and the required consent settings are confirmed. In particular, review Google’s certified CMP requirements for ad serving in the EEA, UK and Switzerland. Confirm that the privacy policy describes any new data handling before enabling ads.

The public `/about`, `/contact`, and `/privacy` routes are linked from navigation or the site-information footer and included in the sitemap. Confirm the privacy notice matches actual provider settings, data retention, and any additional trackers before publication. Never publish generated or copied filler, unreviewed technical claims, or private client code merely to add pages for AdSense.

## Blog database (Vercel)

The portfolio uses Vercel's Next.js server runtime for the blog. Without
`BLOG_DATABASE_URL`, the site continues serving the three bundled launch posts.
Use a **dedicated Postgres database for the portfolio**, not Crawlvero's database.
Do not point Preview deployments at the production database.

1. Create the database, then supply its direct writer URL privately as
   `BLOG_DATABASE_ADMIN_URL` to your local shell. Never put this writer secret in
   a deployment or commit it. Run `npm run blog:db -- init` to create the schema
   and copy the three published posts. This is transactional and safe to rerun:
   it does not overwrite existing posts. Run `npm run blog:db -- check` to verify
   the published copy before connecting the site.
2. Create a separate login in the provider for the site and grant it
   `USAGE ON SCHEMA public` and
   `SELECT ON portfolio_published_blog_posts` only. Do not grant it table access
   or membership in the writer role. Use its pooled, TLS-protected URL for
   `BLOG_DATABASE_URL` in the target Vercel environment. Keep both URLs
   server-side; neither takes a `NEXT_PUBLIC_` prefix. Verify the new deployment
   on a preview using a separate seeded database, then redeploy production
   using its own seeded database. Keep any provider-injected write credentials
   out of runtime environments.
3. Check the blog list, all three existing URLs, RSS, and the sitemap. Confirm
   that a test draft does not appear in any public surface on the preview.
   If a rollback is needed, remove `BLOG_DATABASE_URL` and redeploy to return
   to the three bundled launch posts without deleting the database. Posts
   created after the migration stay in the database but aren't in that fallback.

To save an unpublished draft from your trusted terminal, copy an object from
`lib/launch-posts.json` into a separate JSON file, replace its content and slug,
and run `npm run blog:db -- draft path/to/draft.json`. Re-running updates an
unpublished draft with that slug; it won't overwrite a published post. The date
in the example JSON is ignored when saving a draft. Review the draft file,
then explicitly publish with `npm run blog:db -- publish your-slug`. The
article is available at its URL right away; the list, sitemap and RSS refresh
on requests after the short cache interval. There is no public writing endpoint
or automatic publishing.

### Upload blog images and videos

Use the dedicated **private** Vercel Blob store for the portfolio. Connect it
with Vercel OIDC for hosted reads; use the Blob writer credential privately in
your trusted terminal alongside the blog database authoring credential. Do not
put that static writer token in a hosted or client environment.

1. Save a draft with `npm run blog:db -- draft post.json`.
2. Run `npm run blog:media -- your-slug photo.webp "Short descriptive alt text"`.
   For a video, run
   `npm run blog:media -- your-slug demo.mp4 "Search-box demo" transcript.txt`.
   Describe the actions in the transcript if the demo is silent.
3. Files stay private while the post is a draft. After explicit publication,
   the site issues a temporary read-only URL for each attached file. Nothing is
   uploaded through an unauthenticated public endpoint.

Images: JPEG, PNG, or WebP, up to 10 MiB. Videos: MP4 or WebM, up to 80 MiB.
A draft can have up to eight attachments. Do not use production authoring secrets
for preview smoke tests.
