import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findPost, listPosts } from "@/lib/posts";
import { absolute, author, jsonLd } from "@/lib/site";
import { SponsoredPlacement } from "../sponsored-placement";
type Props = { params: { slug: string } };
export const dynamic = "force-dynamic";
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const post = await findPost(params.slug);
  if (!post) return {};
  const {title, description, published, slug} = post;
  const path = `/blog/${slug}`;
  return { title, description, alternates: { canonical: path }, openGraph: { type: "article", title, description, url: absolute(path), publishedTime: published, authors: [absolute("/#about")], images: ["/images/profile.png"] }, twitter: { card: "summary", title, description, images: ["/images/profile.png"] } };
}
export default async function Post({params}: Props) {
  const post = await findPost(params.slug);
  if (!post) notFound();
  const posts = await listPosts();
  const {title, description, topic, intro, published, sections, snippet, exampleNote, source, slug} = post;
  const url = absolute(`/blog/${slug}`);
  const schema = { "@context": "https://schema.org", "@type": "BlogPosting", headline: title, description, mainEntityOfPage: url, url, datePublished: published, inLanguage: "en", author: { "@type": "Person", name: author, url: absolute("/#about") } };
  return <main><script type="application/ld+json" dangerouslySetInnerHTML={{__html: jsonLd(schema)}} /><article className="max-w-2xl leading-relaxed"><header className="mb-8"><p className="text-sm text-muted-foreground">{topic} · <time dateTime={published}>{new Intl.DateTimeFormat("en", {dateStyle:"long", timeZone:"UTC"}).format(new Date(published))}</time></p><h1 className="my-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1><p className="text-sm">By <Link className="underline" href="/#about">{author}</Link></p></header><p>{intro}</p>{sections.map(([heading, body]) => <section key={heading} className="mt-7"><h2 className="mb-2 text-xl font-semibold">{heading}</h2><p>{body}</p></section>)}<section className="mt-7"><h2 className="mb-2 text-xl font-semibold">Example</h2><p className="mb-3">{exampleNote}</p><pre className="overflow-x-auto rounded-lg border p-4 text-sm" tabIndex={0}><code>{snippet}</code></pre></section><p className="mt-7 text-sm">Further reading: <a href={source[1]} className="underline">{source[0]}</a></p></article><SponsoredPlacement /><nav aria-label="Related articles" className="mt-10 border-t pt-5"><h2 className="text-lg font-semibold">More tech notes</h2><ul className="mt-3 space-y-2">{posts.filter(other => other.slug !== slug).slice(0, 3).map(other => <li key={other.slug}><Link className="underline" href={`/blog/${other.slug}`}>{other.title}</Link></li>)}</ul></nav></main>;
}
