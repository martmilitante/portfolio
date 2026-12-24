"use client";
import Link from "next/link";
import { IHeader } from "../interfaces";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";

const navLinks = [
  { href: "/about", label: "About" },
  { href: "#tools-and-techstacks", label: "Skills" },
  { href: "#projects", label: "Projects" },
  { href: "/blog", label: "Blog" },
  { href: "#experience", label: "Experience" },
  { href: "/contact", label: "Contact" },
];

export default function Header({ setIsOpen, isOpen }: IHeader & { isOpen: boolean }) {
  return (
    <header className="sticky top-0 z-50 border-b bg-card">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8" aria-label="Global">
        <Link href="/" className="min-w-0 text-base font-semibold tracking-tight hover:underline">
          Reymart Militante
        </Link>
        <div className="hidden items-center gap-6 lg:flex">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline underline-offset-4">
              {link.label}
            </Link>
          ))}
        </div>
        <Button id="main-menu-toggle" variant="outline" size="icon" className="shrink-0 lg:hidden" aria-haspopup="dialog" aria-expanded={isOpen} onClick={() => setIsOpen(true)}>
          <Menu className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">Open main menu</span>
        </Button>
      </nav>
    </header>
  );
}
