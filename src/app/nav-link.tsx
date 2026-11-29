"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// Voce del menu principale: la sezione aperta è evidenziata (aria-current).
export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const percorso = usePathname();
  const attiva = href === "/" ? percorso === "/" : percorso === href || percorso.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={attiva ? "page" : undefined}
      className={cn(
        "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        attiva ? "bg-primary text-primary-foreground" : "text-foreground/80 hover:bg-muted",
      )}
    >
      {children}
    </Link>
  );
}
