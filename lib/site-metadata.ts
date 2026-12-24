import type { Metadata } from "next";
import { absolute, author } from "./site";

const socialImage = {
  url: "/images/profile.png",
  width: 750,
  height: 750,
  alt: author,
};

// Next.js 14 merges nested metadata by replacement, not field by field.
// Build the full Open Graph, Twitter and alternate blocks for every public
// page so its share URL, title, description and RSS link stay consistent.
export function pageMetadata({
  title,
  description,
  path,
  published,
}: {
  title: string;
  description: string;
  path: string;
  published?: string;
}): Metadata {
  const url = absolute(path);
  const openGraph = {
    title,
    description,
    url,
    siteName: `${author} Portfolio`,
    locale: "en_US",
    images: [socialImage],
  };

  return {
    title,
    description,
    alternates: {
      canonical: url,
      types: { "application/rss+xml": "/feed.xml" },
    },
    openGraph: published
      ? { ...openGraph, type: "article", publishedTime: published, authors: [absolute("/about")] }
      : { ...openGraph, type: "website" },
    twitter: {
      card: published ? "summary" : "summary_large_image",
      title,
      description,
      images: [socialImage],
      creator: "@martmilitante",
    },
  };
}
