"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { setView } from "@/components/home/work-view";
import { Container } from "@/components/layout/container";
import { cn } from "@/lib/cn";
import { site, type NavItem } from "@/content/site";

const linkClass =
  "inline-flex items-center gap-1 text-sm sm:text-base text-fg-muted transition-colors hover:text-fg aria-[current=page]:text-fg aria-[current=location]:text-fg";

function NavLink({
  item,
  current,
  onNavigate,
  className,
}: {
  item: NavItem;
  current?: "page" | "location";
  onNavigate?: () => void;
  className?: string;
}) {
  if (item.external) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onNavigate}
        className={cn(linkClass, className)}
      >
        {item.label}
        <ArrowUpRight aria-hidden className="size-3.5" />
        <span className="sr-only"> (PDF, opens in a new tab)</span>
      </a>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={current}
      onClick={onNavigate}
      className={cn(linkClass, className)}
    >
      {item.label}
    </Link>
  );
}

const homeSections = [
  { id: "work", href: "/#work" },
  { id: "writing", href: "/blogs" },
  { id: "contact", href: "/#contact" },
];

function useHomeSection(pathname: string) {
  const [active, setActive] = useState<string>();

  useEffect(() => {
    // Direct visits should also return to the matching Selected work tab.
    if (pathname.startsWith("/work/design/")) setView("design");
    if (pathname.startsWith("/work/development/")) setView("development");
    if (pathname !== "/") return;

    function update() {
      const marker = Math.max(160, window.innerHeight * 0.35);
      const atBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      const section = homeSections.findLast(({ id }) => {
        const element = document.getElementById(id);
        return element && element.getBoundingClientRect().top <= marker;
      });
      setActive(atBottom ? "/#contact" : section?.href);
    }

    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);

  return active;
}

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const section = useHomeSection(pathname);

  function currentLink(href: string) {
    if (pathname === "/") return section === href ? "location" : undefined;
    if (pathname.startsWith("/work/") && href === "/#work") return "location";
    if (pathname === href || pathname.startsWith(href + "/")) return "page";
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="border-line bg-bg/80 sticky top-0 z-40 border-b backdrop-blur-md">
      <Container className="flex h-14 items-center justify-between">
        <Link
          href="/#top"
          className="flex items-baseline gap-3 font-semibold"
          onClick={() => setOpen(false)}
        >
          <span className="text-sm tracking-tight sm:text-base">{site.name}</span>
          <span className="text-fg-muted hidden text-sm sm:inline sm:text-base">
            {site.role}
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-7 md:flex">
          {site.nav.map((item) => (
            <NavLink key={item.label} item={item} current={currentLink(item.href)} />
          ))}
        </nav>

        <button
          type="button"
          className="text-fg-muted hover:text-fg -mr-2 grid size-10 place-items-center rounded-full md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <X aria-hidden className="size-5" />
          ) : (
            <Menu aria-hidden className="size-5" />
          )}
        </button>
      </Container>

      {open && (
        <nav
          id="mobile-nav"
          aria-label="Primary"
          className="border-line bg-bg absolute inset-x-0 top-full border-y md:hidden"
        >
          <Container className="flex flex-col py-2">
            {site.nav.map((item) => (
              <NavLink
                key={item.label}
                item={item}
                current={currentLink(item.href)}
                onNavigate={() => setOpen(false)}
                className="h-12 text-base"
              />
            ))}
          </Container>
        </nav>
      )}
    </header>
  );
}
