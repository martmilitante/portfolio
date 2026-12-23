import Link from "next/link";

export default function TrustLinks() {
  return (
    <nav aria-label="Site information" className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm">
      <Link className="underline underline-offset-4" href="/">Portfolio</Link>
      <Link className="underline underline-offset-4" href="/about">About</Link>
      <Link className="underline underline-offset-4" href="/blog">Tech blog</Link>
      <Link className="underline underline-offset-4" href="/contact">Contact</Link>
      <Link className="underline underline-offset-4" href="/privacy">Privacy policy</Link>
    </nav>
  );
}
