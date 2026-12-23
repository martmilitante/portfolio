"use client";

import Image from "next/image";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Clock3, ExternalLink, Github, LockKeyhole } from "lucide-react";
import { projectArr } from "../staticData/data";
import PortfolioProjectPreview from "./PortfolioProjectPreview";

export default function Projects() {
  return (
    <section id="projects" className="px-5 py-16 sm:px-8 sm:py-20">
      <div className="max-w-6xl mx-auto">
        <div
          className="mb-8"
        >
          <h2 className="text-3xl font-semibold sm:text-4xl mb-4">Selected projects</h2>
          <p className="text-muted-foreground max-w-2xl">
            A portfolio of personal projects and selected client work.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projectArr.map((project) => (
            <div
              key={project.heading}
              className="h-full"
            >
              <Card className="bg-card shadow-none h-full flex flex-col overflow-hidden">
                <div className="relative h-48 bg-secondary overflow-hidden border-b">
                  {project.preview === "portfolio" ? (
                    <PortfolioProjectPreview />
                  ) : project.image ? (
                    <Image
                      src={project.image}
                      alt={`${project.heading} preview`}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1280px) 33vw, 400px"
                      className="object-cover object-top"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                      {project.status === "Private" ? (
                        <LockKeyhole className="h-8 w-8" />
                      ) : (
                        <Clock3 className="h-8 w-8" />
                      )}
                    </div>
                  )}
                  <Badge className={`absolute bg-card text-foreground border-border hover:bg-card ${project.preview === "portfolio" ? "bottom-3 right-3" : "left-3 top-3"}`}>
                    {project.status}
                  </Badge>
                </div>

                <CardHeader>
                  <CardTitle className="text-xl font-semibold tracking-tight">
                    {project.heading}
                  </CardTitle>
                  <CardDescription className="text-muted-foreground text-sm">
                    {project.body}
                  </CardDescription>
                </CardHeader>

                <CardContent className="flex-grow">
                  <div className="flex flex-wrap gap-2">
                    {project.technologies.map((tech) => (
                      <Badge
                        key={tech}
                        variant="secondary"
                        className="bg-secondary text-secondary-foreground text-xs font-medium"
                      >
                        {tech}
                      </Badge>
                    ))}
                  </div>
                </CardContent>

                {(project.codeUrl || project.liveUrl) && (
                <CardFooter className="flex justify-between border-t pt-4 gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!project.codeUrl}
                    className="flex-1"
                    asChild={Boolean(project.codeUrl)}
                  >
                    {project.codeUrl ? (
                      <a href={project.codeUrl} target="_blank" rel="noreferrer">
                        <Github className="mr-2 h-4 w-4" />
                        Code
                      </a>
                    ) : (
                      <span>
                        <Github className="mr-2 h-4 w-4" />
                        {project.status === "Private" ? "Private" : "Unavailable"}
                      </span>
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!project.liveUrl}
                    className="flex-1"
                    asChild={Boolean(project.liveUrl)}
                  >
                    {project.liveUrl ? (
                      <a href={project.liveUrl} target="_blank" rel="noreferrer">
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Live site
                      </a>
                    ) : (
                      <span>
                        <Clock3 className="mr-2 h-4 w-4" />
                        Soon
                      </span>
                    )}
                  </Button>
                </CardFooter>
                )}
              </Card>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}