import Link from "next/link";
export default function BlogLayout({children}: {children: React.ReactNode}) {
  return <div className="mx-auto max-w-4xl px-6 py-10"><nav aria-label="Blog navigation" className="mb-12 flex flex-wrap gap-6 text-sm font-semibold"><Link href="/">Portfolio</Link><Link href="/blog">Tech blog</Link><a href="/feed.xml">RSS</a></nav>{children}</div>;
}
