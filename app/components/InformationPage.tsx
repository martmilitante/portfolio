import Link from "next/link";
import TrustLinks from "./TrustLinks";

export default function InformationPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <nav aria-label="Main navigation" className="mb-12 flex flex-wrap gap-5 text-sm font-semibold">
        <Link href="/">Portfolio</Link>
        <Link href="/about">About</Link>
        <Link href="/blog">Tech blog</Link>
        <Link href="/contact">Contact</Link>
      </nav>
      <main>{children}</main>
      <footer className="mt-12 border-t py-8 text-muted-foreground"><TrustLinks /></footer>
    </div>
  );
}
