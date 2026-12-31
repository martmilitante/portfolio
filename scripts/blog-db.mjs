import { readFile } from "node:fs/promises";
import postgres from "postgres";

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const textFields = { title: 160, description: 320, topic: 80, intro: 8000, snippet: 16000, exampleNote: 8000 };
const text = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const pair = (value) => Array.isArray(value) && value.length === 2 && text(value[0], 160) && text(value[1], 8000);

function validate(post) {
  if (!post || !text(post.slug, 100) || !slugPattern.test(post.slug)) throw new Error("Invalid post slug.");
  const content = Object.fromEntries(Object.entries(textFields).map(([key, max]) => {
    if (!text(post[key], max)) throw new Error(`Invalid field: ${key}.`);
    return [key, post[key]];
  }));
  if (!Array.isArray(post.sections) || post.sections.length < 1 || post.sections.length > 30 || !post.sections.every(pair)
      || new Set(post.sections.map(([heading]) => heading)).size !== post.sections.length) throw new Error("Invalid sections.");
  if (!pair(post.source) || !/^https:\/\//i.test(post.source[1])) throw new Error("The source must be an HTTPS link.");
  const sourceUrl = new URL(post.source[1]);
  if (sourceUrl.protocol !== "https:" || sourceUrl.username || sourceUrl.password) throw new Error("Invalid source URL.");
  return { slug: post.slug, content: { ...content, sections: post.sections, source: [post.source[0], sourceUrl.href] } };
}

const [command, arg] = process.argv.slice(2);
if (!["init", "draft", "publish", "check", "revision-schema"].includes(command) || (["draft", "publish"].includes(command) && !arg)) {
  console.error("Usage: npm run blog:db -- init | check | revision-schema | draft <post.json> | publish <slug>");
  process.exit(2);
}

const url = process.env.BLOG_DATABASE_ADMIN_URL;
if (!url) {
  console.error("Set BLOG_DATABASE_ADMIN_URL privately in your shell. The app uses BLOG_DATABASE_URL instead.");
  process.exit(2);
}

const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 5 });
try {
  if (command === "revision-schema") {
    // Admin-only additive migration, never seeds or edits public blog posts.
    const ddl = await readFile(new URL("../db/blog-revisions.sql", import.meta.url), "utf8");
    await sql.begin(tx => tx.unsafe(ddl).simple());
    console.log("Published revision schema prepared. Grant CMS author access separately.");
  } else if (command === "init" || command === "check") {
    const launch = JSON.parse(await readFile(new URL("../lib/launch-posts.json", import.meta.url), "utf8"));
    if (command === "init") {
      const ddl = await readFile(new URL("../db/blog.sql", import.meta.url), "utf8");
      await sql.begin(async (tx) => {
        await tx.unsafe(ddl).simple();
        await tx.unsafe(await readFile(new URL("../db/blog-revisions.sql", import.meta.url), "utf8")).simple();
        for (const original of launch) {
          const { slug, content } = validate(original);
          await tx`INSERT INTO portfolio_blog_posts (slug, content, published_at)
                   VALUES (${slug}, ${tx.json(content)}, ${original.published + "T00:00:00Z"}::timestamptz)
                   ON CONFLICT (slug) DO NOTHING`;
        }
      });
    }
    const rows = await sql`SELECT slug FROM portfolio_published_blog_posts`;
    if (!launch.every(post => rows.some(row => row.slug === post.slug))) {
      throw new Error("One or more launch posts are missing from the published view.");
    }
    console.log(`All ${launch.length} launch posts verified in the published view.`);
  } else if (command === "draft") {
    const { slug, content } = validate(JSON.parse(await readFile(arg, "utf8")));
    const result = await sql`INSERT INTO portfolio_blog_posts (slug, content)
      VALUES (${slug}, ${sql.json(content)})
      ON CONFLICT (slug) DO UPDATE SET content = excluded.content ||
        CASE WHEN portfolio_blog_posts.content ? 'media'
          THEN jsonb_build_object('media', portfolio_blog_posts.content->'media') ELSE '{}'::jsonb END
      WHERE portfolio_blog_posts.published_at IS NULL
      RETURNING slug`;
    if (!result.length) throw new Error("That slug is already published. No changes were made.");
    console.log(`Draft saved: ${slug}`);
  } else {
    if (!text(arg, 100) || !slugPattern.test(arg)) throw new Error("Invalid post slug.");
    const result = await sql`UPDATE portfolio_blog_posts SET published_at = now()
      WHERE slug = ${arg} AND published_at IS NULL RETURNING slug`;
    if (!result.length) throw new Error("No unpublished draft with that slug. No changes were made.");
    console.log(`Published: ${arg}`);
  }
} catch (error) {
  // Do not dump driver errors, queries, credentials or post text into logs.
  const code = typeof error?.code === "string" ? ` (${error.code})` : "";
  const message = error?.constructor === Error && !error.code ? error.message : "Blog database command failed.";
  console.error(message + code);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 3 });
}
