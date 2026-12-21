import { listPosts } from "@/lib/posts";
import { absolute, author } from "@/lib/site";
const esc = (value: string) => value.replace(/[&<>\u0022']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[char] ?? char));
export const dynamic = "force-dynamic";
export async function GET() {
  const posts = await listPosts();
  const items = posts.slice(0, 30).map(post => {
    const url = esc(absolute(`/blog/${post.slug}`));
    return `<item><title>${esc(post.title)}</title><link>${url}</link><guid>${url}</guid><description>${esc(post.description)}</description><pubDate>${new Date(post.published).toUTCString()}</pubDate></item>`;
  }).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(author)} Tech Blog</title><link>${absolute("/blog")}</link><description>Practical web engineering notes</description>${items}</channel></rss>`, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
