"use client";

import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Code2, Briefcase, GraduationCap } from "lucide-react";

import profile from "@/lib/profile.json";

export default function About({ standalone = false }: { standalone?: boolean }) {
  const highlights = [
    {
      icon: <Briefcase className="h-6 w-6 text-emerald-500" />,
      title: profile.experience,
      description: "Experience",
    },
    {
      icon: <GraduationCap className="h-6 w-6 text-slate-500" />,
      title: "EVSU",
      description: "Education",
    },
    {
      icon: <Code2 className="h-6 w-6 text-blue-500" />,
      title: "AI & Agentic",
      description: "Development",
    },
  ];

  return (
    <section id="about" className={standalone ? "py-12 relative" : "py-24 px-6 lg:px-12 relative"}>
      <div className="max-w-6xl mx-auto">
        <motion.div
          initial={false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight">
            About{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-slate-600">
              Me
            </span>
          </h2>
          <p className="text-muted-foreground/90 text-lg max-w-2xl mx-auto font-light">
            {profile.headline} focused on maintainable applications and AI-assisted engineering.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={false}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="space-y-6"
          >
            <p className="text-lg leading-relaxed text-muted-foreground/90 font-light">
              I build responsive applications, integrate reliable APIs, and develop data-driven features. My approach combines React, TypeScript, Node.js, and SQL with specification-driven workflows, coding agents, testing, and code review.
            </p>
            <p className="text-lg leading-relaxed text-muted-foreground/90 font-light">
              Based in {profile.location}.
            </p>
            <p className="text-lg leading-relaxed text-muted-foreground/90 font-light">
              Education: {profile.education.institution}, {profile.education.location} ({profile.education.year}).
            </p>
          </motion.div>

          <motion.div
            initial={false}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-6"
          >
            {highlights.map((item, index) => (
              <Card
                key={index}
                className="glass-card border-white/10 hover:border-white/20 hover:shadow-lg hover:shadow-emerald-600/10 transition-all duration-300 group"
              >
                <CardContent className="p-6 flex flex-col items-center text-center space-y-4">
                  <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-600/10 to-slate-600/10 group-hover:from-emerald-600/20 group-hover:to-slate-600/20 transition-all duration-300">
                    {item.icon}
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold tracking-tight">{item.title}</h3>
                    <p className="text-muted-foreground/80 text-sm font-light">{item.description}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
