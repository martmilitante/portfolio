import profile from "@/lib/profile.json";

export default function TechStack() {
  return (
    <section id="tools-and-techstacks" className="border-b px-5 py-16 sm:px-8 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <h2 className="mb-8 text-3xl font-semibold sm:text-4xl">Technical skills</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {profile.skills.map((category) => (
            <article key={category.name} className="min-w-0 rounded-md border bg-card p-5 sm:p-6">
              <h3 className="mb-4 text-lg font-semibold">{category.name}</h3>
              <ul className="flex flex-wrap gap-2">
                {category.items.map((item) => (
                  <li key={item} className="max-w-full break-words rounded-sm bg-secondary px-2.5 py-1.5 text-sm text-secondary-foreground">{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
