"use client";

import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Mail, Send } from "lucide-react";
import Link from "next/link";
import { linkedinUrl } from "@/lib/site";
import {
  GitHubLogoIcon,
  LinkedInLogoIcon,
} from "@radix-ui/react-icons";

export default function Contact({ standalone = false }: { standalone?: boolean }) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    company: "",
    message: "",
    website: "",
  });
  const [formStatus, setFormStatus] = useState<
    "idle" | "sending" | "success" | "error"
  >("idle");

  const handleChange = (
    field: keyof typeof formData,
    value: string
  ) => {
    setFormData((current) => ({ ...current, [field]: value }));
    setFormStatus("idle");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setFormStatus("sending");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "Contact form request failed");
      }

      setFormData({ name: "", email: "", company: "", message: "", website: "" });
      setFormStatus("success");
      toast.success("Message sent successfully");
    } catch (error) {
      setFormStatus("error");
      toast.error("Message could not be sent", {
        description:
          error instanceof Error
            ? error.message
            : "Please try again in a moment.",
      });
    }
  };

  return (
    <section id="contact" className={standalone ? "py-12 relative" : "px-5 py-16 sm:px-8 sm:py-20"}>
      <div className="max-w-5xl mx-auto">
        <div
          className="mb-8"
        >
          <h2 className="text-3xl font-semibold sm:text-4xl mb-4">Contact</h2>
          <p className="text-muted-foreground max-w-2xl">
            Use the form or email for project and professional inquiries.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div
            className="space-y-8"
          >
            <div>
              <h3 className="text-2xl font-bold mb-4 tracking-tight">
                Contact details
              </h3>
              <p className="text-muted-foreground">
                Reach me by email or through my professional profiles.
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 shrink-0 rounded-md bg-secondary flex items-center justify-center text-primary">
                <Mail className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Email me at</p>
                <a
                  href="mailto:martmorbos@gmail.com"
                  className="break-all text-base font-semibold underline underline-offset-4"
                >
                  martmorbos@gmail.com
                </a>
              </div>
            </div>

            <div className="pt-6 border-t">
              <p className="text-sm text-muted-foreground mb-4">
                Connect on social media
              </p>
              <div className="flex flex-wrap gap-3">
                {[
                  {
                    icon: GitHubLogoIcon,
                    href: "https://github.com/martmilitante",
                    label: "GitHub",
                  },
                  {
                    icon: LinkedInLogoIcon,
                    href: linkedinUrl,
                    label: "LinkedIn",
                  },
                ].map((social) => {
                  const Icon = social.icon;
                  return (
                    <Button
                      key={social.href}
                      variant="outline"
                      className="rounded-md"
                      asChild
                    >
                      <Link href={social.href} target="_blank" rel="noreferrer" aria-label={social.label}>
                        <Icon aria-hidden="true" className="mr-2 w-5 h-5" />
                        {social.label}
                      </Link>
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>

          <div
          >
            <Card className="bg-card shadow-none">
              <CardContent className="p-4 sm:p-8">
                <form
                  className="space-y-6"
                  onSubmit={handleSubmit}
                >
                  <div className="space-y-2">
                    <label htmlFor="name" className="text-sm font-semibold text-foreground">
                      Name
                    </label>
                    <Input
                      id="name"
                      name="name"
                      placeholder="John Doe"
                      value={formData.name}
                      onChange={(event) => handleChange("name", event.target.value)}
                      autoComplete="name"
                      required
                      className="bg-card focus:border-ring"
                    />
                  </div>
                  <div className="absolute -left-[9999px]" aria-hidden="true">
                    <label htmlFor="website">Website</label>
                    <Input id="website" name="website" tabIndex={-1} autoComplete="off" value={formData.website} onChange={(event) => handleChange("website", event.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="email" className="text-sm font-semibold text-foreground">
                      Email
                    </label>
                    <Input
                      id="email"
                      type="email"
                      name="email"
                      placeholder="john@example.com"
                      value={formData.email}
                      onChange={(event) => handleChange("email", event.target.value)}
                      autoComplete="email"
                      required
                      className="bg-card focus:border-ring"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="company" className="text-sm font-semibold text-foreground">
                      Company <span className="font-normal text-muted-foreground">(optional)</span>
                    </label>
                    <Input
                      id="company"
                      name="company"
                      placeholder="Acme Inc."
                      value={formData.company}
                      onChange={(event) => handleChange("company", event.target.value)}
                      autoComplete="organization"
                      className="bg-card focus:border-ring"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="message" className="text-sm font-semibold text-foreground">
                      Message
                    </label>
                    <Textarea
                      id="message"
                      name="message"
                      placeholder="Tell me about your project..."
                      value={formData.message}
                      onChange={(event) => handleChange("message", event.target.value)}
                      required
                      className="min-h-[150px] bg-card focus:border-ring resize-y"
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">Your contact details and message are sent through EmailJS to deliver your inquiry. See the <Link className="underline" href="/privacy">privacy policy</Link>.</p>
                  <Button
                    type="submit"
                    disabled={formStatus === "sending"}
                    className="w-full font-semibold"
                  >
                    {formStatus === "sending" ? "Sending..." : "Send Message"}
                    {formStatus === "sending" ? (
                      <Loader2 className="ml-2 w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="ml-2 w-4 h-4" />
                    )}
                  </Button>
                  <p
                    className="text-sm text-muted-foreground"
                    role="status"
                    aria-live="polite"
                  >
                    {formStatus === "success"
                      ? "Message sent successfully. I will get back to you soon."
                      : formStatus === "error"
                        ? "Unable to send your message. Please try again later."
                        : "Your inquiry is sent via EmailJS."}
                  </p>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
