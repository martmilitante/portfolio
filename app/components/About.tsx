import profile from "@/lib/profile.json";

export default function About({ standalone = false }: { standalone?: boolean }) {
  return (
    <section id="about" className={standalone ? "py-10" : "border-b px-5 py-16 sm:px-8 sm:py-20"}>
      <div className="mx-auto max-w-6xl">
        <h2 className="mb-6 text-3xl font-semibold sm:text-4xl">About me</h2>
        <div className="grid items-start gap-8 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="space-y-4 text-muted-foreground">
            <p>I build responsive applications, integrate reliable APIs, and develop data-driven features. My approach combines React, TypeScript, Node.js, and SQL with specification-driven workflows, coding agents, testing, and code review.</p>
            <p>Based in {profile.location}.</p>
          </div>
          <dl className="rounded-md border bg-card p-5 text-sm">
            <div className="border-b pb-4">
              <dt className="text-muted-foreground">Professional experience</dt>
              <dd className="mt-1 text-xl font-semibold">{profile.experience}</dd>
            </div>
            <div className="pt-4">
              <dt className="text-muted-foreground">Education</dt>
              <dd className="mt-1 font-semibold">{profile.education.institution}</dd>
              <dd className="mt-1 text-muted-foreground">{profile.education.location} · {profile.education.year}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
