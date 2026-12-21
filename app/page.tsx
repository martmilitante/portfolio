import type { Metadata } from "next";
import { listPosts } from "@/lib/posts";
import PortfolioHome from "./PortfolioHome";

export const metadata: Metadata = { alternates: { canonical: "/", types: { "application/rss+xml": "/feed.xml" } } };

export const dynamic = "force-dynamic";

export default async function Page() {
  // Keep the portfolio reachable even if its optional blog database is down.
  const posts = await listPosts().catch(() => []);
  return <PortfolioHome latestPosts={posts.slice(0, 3).map(({ slug, title }) => ({ slug, title }))} />;
}
