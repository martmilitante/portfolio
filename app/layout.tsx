import "./globals.css";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import ScrollProgress from "./components/ScrollProgress";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Toaster } from "sonner";
import { author, absolute, jsonLd, linkedinUrl, siteUrl } from "@/lib/site";

import profile from "@/lib/profile.json";

const profileTitle = `${author} | ${profile.headline} | ${profile.specialization}`;
const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: profileTitle,
    template: "%s | Reymart Militante",
  },
  description: profile.metaDescription,
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
  authors: [
    {
      name: "Reymart Militante",
      url: linkedinUrl,
    },
  ],
  creator: "Reymart Militante",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://reymartmilitante.dev",
    title: profileTitle,
    description: profile.metaDescription,
    siteName: "Reymart Militante Portfolio",
    images: [
      {
        url: "/images/profile.png",
        width: 800,
        height: 800,
        alt: "Reymart Militante",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: profileTitle,
    description: profile.metaDescription,
    images: ["/images/profile.png"],
    creator: "@martmilitante",
  },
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
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <body className={`${inter.className} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
            "@context": "https://schema.org", "@type": "Person", "@id": absolute("/#about"),
            name: author, url: siteUrl, jobTitle: profile.headline, description: profile.metaDescription,
            sameAs: [linkedinUrl], alumniOf: { "@type": "CollegeOrUniversity", name: profile.education.institution },
          }) }} />
          <ScrollProgress />
          <Toaster position="bottom-right" richColors closeButton />
          {children}
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
