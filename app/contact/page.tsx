import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site-metadata";
import Contact from "../components/Contact";
import InformationPage from "../components/InformationPage";
import Link from "next/link";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description: "Contact Reymart Militante about software development, technical articles, projects, or privacy questions.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <InformationPage>
      <h1 className="text-4xl font-bold tracking-tight">Contact Reymart Militante</h1>
      <p className="mt-4 max-w-2xl text-muted-foreground">For technical article feedback, project inquiries, or privacy questions, use the contact form below or email <a className="underline break-all" href="mailto:martmorbos@gmail.com">martmorbos@gmail.com</a>.</p>
      <p className="mt-2 text-sm text-muted-foreground">See the <Link className="underline" href="/privacy">privacy policy</Link> for how inquiries are handled.</p>
      <Contact standalone />
    </InformationPage>
  );
}
