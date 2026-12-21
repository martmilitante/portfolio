import type { Metadata } from "next";
import PortfolioHome from "./PortfolioHome";

export const metadata: Metadata = { alternates: { canonical: "/", types: { "application/rss+xml": "/feed.xml" } } };

export default function Page() {
  return <PortfolioHome />;
}
