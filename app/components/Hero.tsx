import { Button } from "@/components/ui/button";
import Link from "next/link";
import profile from "@/lib/profile.json";

export default function Hero() {
  return (
    <section id="hero" className="border-b bg-card">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="max-w-3xl">
          <p className="mb-4 text-sm font-medium text-muted-foreground">{profile.location}</p>
          <h1 className="text-4xl font-semibold leading-tight sm:text-6xl">Reymart Militante</h1>
          <p className="mt-4 text-2xl font-medium leading-snug text-primary sm:text-3xl">{profile.headline}</p>
          <p className="mt-1 text-lg text-muted-foreground">{profile.specialization}</p>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">{profile.summary}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild><Link href="#projects">View projects</Link></Button>
            <Button size="lg" variant="outline" asChild><Link href="#contact">Contact me</Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
}
