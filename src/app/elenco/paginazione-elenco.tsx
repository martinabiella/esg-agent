import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { numeriPagina, type Paginazione } from "@/lib/elenco";
import { cn } from "@/lib/utils";

const base = "flex h-9 min-w-9 items-center justify-center rounded-full px-3 text-sm font-semibold";

// «Elementi 26-50 di 84» e i numeri di pagina. Non compare se c'è una pagina sola.
export function PaginazioneElenco({
  paginazione: p,
  totale,
  nome,
  href,
}: {
  paginazione: Paginazione;
  totale: number;
  nome: string;
  href: (pagina: number) => string;
}) {
  if (totale === 0) return null;
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        {nome} {p.da}–{p.a} di {totale}
      </p>
      {p.pagine > 1 && (
        <nav aria-label="Pagine" className="flex items-center gap-1">
          {p.pagina > 1 ? (
            <Link href={href(p.pagina - 1)} aria-label="Pagina precedente" className={cn(base, "hover:bg-muted")}>
              <ChevronLeft aria-hidden className="size-4" />
            </Link>
          ) : null}
          {numeriPagina(p.pagina, p.pagine).map((n, i) =>
            n === null ? (
              <span key={`salto-${i}`} aria-hidden className="px-1 text-muted-foreground">…</span>
            ) : (
              <Link
                key={n}
                href={href(n)}
                aria-current={n === p.pagina ? "page" : undefined}
                className={cn(base, n === p.pagina ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
              >
                {n}
              </Link>
            ),
          )}
          {p.pagina < p.pagine ? (
            <Link href={href(p.pagina + 1)} aria-label="Pagina successiva" className={cn(base, "hover:bg-muted")}>
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          ) : null}
        </nav>
      )}
    </div>
  );
}
