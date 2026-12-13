"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Preguntar" },
  { href: "/resultados", label: "Resultados" },
] as const;

const item = "flex items-center px-3 py-2.5 whitespace-nowrap focus-visible:outline-bar-ink focus-visible:-outline-offset-2";

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Secciones" className="-mx-3 flex">
      {LINKS.map(({ href, label }) => {
        const active = path === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`${item} ${active ? "bg-bg text-text" : "hover:bg-bar-ink hover:text-bar"}`}
          >
            {label}
          </Link>
        );
      })}
      <a href="https://portafolio-dbarros.vercel.app" className={`${item} hover:bg-bar-ink hover:text-bar`}>
        Portafolio
      </a>
    </nav>
  );
}
