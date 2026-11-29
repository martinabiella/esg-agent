"use client";

import { usePathname } from "next/navigation";

// Logo e menu non hanno senso prima dell'accesso: nelle pagine /auth/* (accesso, uscita,
// reimpostazione della password) l'intestazione non compare.
export function Intestazione({ children }: { children: React.ReactNode }) {
  const percorso = usePathname();
  if (percorso.startsWith("/auth/")) return null;
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-6 py-3">{children}</header>
  );
}
