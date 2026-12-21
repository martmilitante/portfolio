import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import postgres from "postgres";
import launchPosts from "./launch-posts.json";

type PostContent = Omit<(typeof launchPosts)[number], "slug" | "published">;
type Post = PostContent & { slug: string; published: string; media?: unknown };
type Summary = Pick<Post, "slug" | "title" | "description" | "topic" | "published">;

let db: ReturnType<typeof postgres> | undefined;
function database() {
  const url = process.env.BLOG_DATABASE_URL;
  if (!url) return;
  // One connection per warm instance. Disable named prepares for transaction poolers.
  return db ??= postgres(url, { max: 1, prepare: false, idle_timeout: 20, connect_timeout: 5 });
}

export const listPosts = unstable_cache(async (): Promise<Summary[]> => {
  const sql = database();
  if (!sql) {
    return launchPosts.map(({ slug, title, description, topic, published }) => ({ slug, title, description, topic, published }));
  }
  return sql<Summary[]>`
    SELECT slug, content->>'title' AS title, content->>'description' AS description,
           content->>'topic' AS topic, to_char(published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS published
    FROM portfolio_published_blog_posts
    ORDER BY published_at DESC, id ASC
  `;
}, ["portfolio-blog-summaries-v1", process.env.BLOG_DATABASE_URL ? "database" : "bundled"], { revalidate: 60 });

export const findPost = cache(async (slug: string): Promise<Post | undefined> => {
  if (slug.length > 100 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return;
  const sql = database();
  if (!sql) return launchPosts.find(post => post.slug === slug);
  const [row] = await sql<{ slug: string; content: PostContent; published: string }[]>`
    SELECT slug, content, to_char(published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS published
    FROM portfolio_published_blog_posts
    WHERE slug = ${slug}
  `;
  return row && { ...row.content, slug: row.slug, published: row.published };
});
