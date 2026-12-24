import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { mediaPath, publishedMedia } from "@/lib/blog-media";
import { findPost, listPosts } from "@/lib/posts";
import { absolute, author, jsonLd } from "@/lib/site";
import { pageMetadata } from "@/lib/site-metadata";
import { relatedArticles } from "@/lib/blog-discovery.mjs";
import { SponsoredPlacement } from "../sponsored-placement";
import CodeExample from "../CodeExample";
type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const post = await findPost((await params).slug);
  if (!post) return {};
  const {title, description, published, slug} = post;
  const path = `/blog/${slug}`;
  return pageMetadata({ title, description, path, published });
}
export default async function Post({params}: Props) {
  const post = await findPost((await params).slug);
  if (!post) notFound();
  const posts = await listPosts();
  const {title, description, topic, intro, published, sections, snippet, exampleNote, source, slug} = post;
  const url = absolute(`/blog/${slug}`);
  const media = publishedMedia(post.media, slug);
  const schema = { "@context": "https://schema.org", "@type": "BlogPosting", headline: title, description, mainEntityOfPage: url, url, datePublished: published, inLanguage: "en", author: { "@type": "Person", "@id": absolute("/#about"), name: author, url: absolute("/about") } };
  const breadcrumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Portfolio", item: absolute("/") },
    { "@type": "ListItem", position: 2, name: "Tech blog", item: absolute("/blog") },
    { "@type": "ListItem", position: 3, name: title, item: url },
  ] };
  const related = relatedArticles(posts, { slug, topic });

  return <main><script type="application/ld+json" dangerouslySetInnerHTML={{__html: jsonLd(schema)}} /><script type="application/ld+json" dangerouslySetInnerHTML={{__html: jsonLd(breadcrumbs)}} />
    <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground"><ol className="flex flex-wrap gap-x-2 gap-y-1"><li><Link href="/" className="underline underline-offset-4">Portfolio</Link></li><li><span aria-hidden="true" className="mr-2">/</span><Link href="/blog" className="underline underline-offset-4">Tech blog</Link></li><li aria-current="page"><span aria-hidden="true" className="mr-2">/</span>{title}</li></ol></nav><article className="max-w-2xl leading-relaxed"><header className="mb-8"><p className="text-sm text-muted-foreground">{topic} · <time dateTime={published}>{new Intl.DateTimeFormat("en", {dateStyle:"long", timeZone:"UTC"}).format(new Date(published))}</time></p><h1 className="my-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1><p className="text-sm">By <Link className="underline" href="/about">{author}</Link></p></header><p>{intro}</p>{sections.map(([heading, body]) => <section key={heading} className="mt-7"><h2 className="mb-2 text-xl font-semibold">{heading}</h2><p>{body}</p></section>)}<section className="mt-7"><h2 className="mb-2 text-xl font-semibold">Example</h2><p className="mb-3">{exampleNote}</p><CodeExample source={snippet} /></section><p className="mt-7 text-sm">Further reading: <a href={source[1]} className="underline">{source[0]}</a></p>{media.map(item => {
    const src = mediaPath(slug, item.id);
    return <figure className="mt-8" key={item.id}>{item.kind === "image"
      ? (
        // eslint-disable-next-line @next/next/no-img-element -- Private Blob URLs must be fetched by the browser.
        <img src={src} alt={item.label} loading="lazy" decoding="async" className="h-auto w-full rounded-lg border" />
      ) : <video src={src} controls preload="metadata" playsInline aria-label={item.label} className="w-full rounded-lg border" />}
      {item.kind === "video" && <figcaption className="mt-2 text-sm"><p>{item.label}</p><details className="mt-2"><summary>Video transcript</summary><p className="whitespace-pre-wrap">{item.transcript}</p></details></figcaption>}
    </figure>;
  })}</article><SponsoredPlacement /><nav aria-label="Related articles" className="mt-10 border-t pt-5"><h2 className="text-lg font-semibold">More tech notes</h2><ul className="mt-3 space-y-2">{related.map(other => <li key={other.slug}><Link className="underline decoration-primary underline-offset-4" href={`/blog/${other.slug}`}>{other.title}</Link></li>)}</ul></nav></main>;
}
