import { connection } from "next/server";
import { NavLink } from "./nav-link";
import { auth } from "@/lib/auth";
import { UserButton } from "@/components/auth/user/user-button";

const voci = [
  { href: "/", label: "Panoramica" },
  { href: "/normative", label: "Normative" },
  { href: "/settori", label: "Settori" },
  { href: "/clienti", label: "Clienti" },
  { href: "/notizie", label: "Notizie" },
  { href: "/fonti", label: "Fonti" },
  { href: "/non-rilevanti", label: "Non rilevanti" },
];

export async function MenuUtente() {
  await connection();
  const { data: sessione } = await auth.getSession();
  if (!sessione?.user) return null;
  return (
    <>
      <nav className="flex flex-wrap gap-1" aria-label="Navigazione principale">
        {voci.map((v) => (
          <NavLink key={v.href} href={v.href}>
            {v.label}
          </NavLink>
        ))}
      </nav>
      <UserButton className="ml-auto" size="icon" align="end" hideSettings />
    </>
  );
}
