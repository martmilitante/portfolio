import type { MetadataRoute } from "next";
import { absolute } from "@/lib/site";
import { listPosts } from "@/lib/posts";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await listPosts();
  return ["/", "/about", "/contact", "/privacy", "/blog", ...posts.map(({slug}) => "/blog/" + slug)].map(path => ({ url: absolute(path) }));
}
