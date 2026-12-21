import type { MetadataRoute } from "next";
import { absolute } from "@/lib/site";
import { posts } from "@/lib/posts";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/blog", ...posts.map(({slug}) => "/blog/" + slug)].map(path => ({ url: absolute(path) }));
}
