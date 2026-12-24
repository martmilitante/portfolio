import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site-metadata";
import Link from "next/link";
import About from "../components/About";
import InformationPage from "../components/InformationPage";
import { absolute, author, jsonLd, linkedinUrl } from "@/lib/site";
import profile from "@/lib/profile.json";


export const metadata: Metadata = pageMetadata({
  title: "About",
  description: `Learn about Reymart Militante’s software engineering experience, ${profile.specialization.toLowerCase()}, education, and technical writing.`,
  path: "/about",
});

export default function AboutPage() {
  return (
    <InformationPage>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
        "@context": "https://schema.org", "@type": "ProfilePage", url: absolute("/about"),
        mainEntity: { "@type": "Person", "@id": absolute("/#about"), name: author, url: absolute("/about"), sameAs: [linkedinUrl] },
      }) }} />
      <h1 className="text-4xl font-bold tracking-tight">About Reymart Militante</h1>
      <p className="mt-4 max-w-2xl text-muted-foreground">
        This is my personal developer portfolio and technical blog. I use it to share my work, software engineering concepts, and examples that readers can try themselves.
      </p>
      <About standalone />
      <section className="max-w-2xl space-y-4 leading-relaxed">
        <h2 className="text-2xl font-semibold">About the technical blog</h2>
        <p>The articles focus on practical development problems: React, TypeScript, Node.js, API reliability and testing. The code examples and references are intended to help readers reproduce each technique and understand why it matters.</p>
        <p>If an example needs a correction or clarification, please <Link className="underline" href="/contact">get in touch</Link>.</p>
        <p>Explore my <Link className="underline" href="/#projects">projects</Link>, read the <Link className="underline" href="/blog">latest articles</Link>, or find me on <a className="underline" href={linkedinUrl}>LinkedIn</a>.</p>
      </section>
    </InformationPage>
  );
}
