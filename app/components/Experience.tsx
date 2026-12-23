import profile from "@/lib/profile.json";

export default function Experience() {
  return (
    <section id="experience" className="border-y bg-card px-5 py-16 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 className="mb-8 text-3xl font-semibold sm:text-4xl">Experience</h2>
        <ol className="divide-y border-y">
          {profile.roles.map((exp) => (
            <li key={exp.company} className="grid gap-2 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{exp.date}</p>
                <h3 className="mt-2 text-xl font-semibold">{exp.title}</h3>
                <p className="text-muted-foreground">{exp.company}</p>
              </div>
              <p className="text-muted-foreground">{exp.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
