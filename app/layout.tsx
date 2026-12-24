import "./globals.css";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Toaster } from "sonner";
import { author, absolute, jsonLd, linkedinUrl, siteUrl } from "@/lib/site";
import { pageMetadata } from "@/lib/site-metadata";

import profile from "@/lib/profile.json";

const profileTitle = `${author} | ${profile.headline} | ${profile.specialization}`;
const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  ...pageMetadata({ title: profileTitle, description: profile.metaDescription, path: "/" }),
  metadataBase: new URL(siteUrl),
  // Only concrete public pages declare canonicals; do not give missing routes the homepage canonical.
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
  title: {
    default: profileTitle,
    template: "%s | Reymart Militante",
  },
  authors: [
    {
      name: "Reymart Militante",
      url: linkedinUrl,
    },
  ],
  creator: "Reymart Militante",
  robots: {
    index: process.env.VERCEL_ENV !== "preview",
    follow: true,
    googleBot: {
      index: process.env.VERCEL_ENV !== "preview",
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light">
      <body className={`${inter.className} antialiased`}>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
            "@context": "https://schema.org", "@type": "Person", "@id": absolute("/#about"),
            name: author, url: absolute("/about"), jobTitle: profile.headline, description: profile.metaDescription,
            sameAs: [linkedinUrl], alumniOf: { "@type": "CollegeOrUniversity", name: profile.education.institution },
          }) }} />
          <Toaster theme="light" position="bottom-right" richColors closeButton />
          {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
