import type { Metadata } from "next";
import Link from "next/link";
import { listPosts } from "@/lib/posts";
import { pageMetadata } from "@/lib/site-metadata";
const title = "Tech blog";
const description = "Practical notes on React, TypeScript, Node.js, and testing web applications.";
export const metadata: Metadata = pageMetadata({ title, description, path: "/blog" });
export const dynamic = "force-dynamic";
export default async function Blog() {
  const posts = await listPosts();
  return <main><h1 className="text-4xl font-bold tracking-tight">Tech blog</h1><p className="mb-8 mt-3 text-muted-foreground">{description}</p><ul className="space-y-5">{posts.map(post => <li key={post.slug} className="rounded-xl border p-5"><p className="text-sm text-muted-foreground">{post.topic} · <time dateTime={post.published}>{new Intl.DateTimeFormat("en", {dateStyle: "long", timeZone: "UTC"}).format(new Date(post.published))}</time></p><h2 className="mt-2 text-xl font-semibold"><Link className="underline decoration-primary underline-offset-4" href={`/blog/${post.slug}`}>{post.title}</Link></h2><p className="mt-3 text-muted-foreground">{post.description}</p></li>)}</ul></main>;
}
