import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Novita } from "@/db/novita";
import { etichettaStato } from "@/lib/etichette";
import { PERIODI_NOVITA } from "@/lib/periodo-novita";

function Voce({ n }: { n: Novita }) {
  if (n.tipo === "notizia") {
    return (
      <>
        <Link href={`/notizie?notizia=${n.notiziaId}`} className="font-medium hover:underline">
          {n.titolo}
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">Nuova Notizia</Badge>
          <span className="text-sm text-muted-foreground">{n.fonte}</span>
        </div>
      </>
    );
  }
  return (
    <>
      <Link href={`/normative/${n.attoId}`} className="font-medium hover:underline">
        {n.titolo}
      </Link>
      <div className="flex flex-wrap items-center gap-1.5">
        {n.tipo === "atto" ? (
          <Badge variant="secondary">Nuovo Atto</Badge>
        ) : (
          <Badge variant="outline">Stato: {etichettaStato[n.stato]}</Badge>
        )}
      </div>
    </>
  );
}

// Storico delle Novità (vedi GLOSSARY.md), anche già controllate: l'Avviso di conferma
// resta la coda da controllare. Il periodo è un filtro nell'URL.
export function ElencoNovita({ novita, giorni }: { novita: Novita[]; giorni: number }) {
  return (
    <>
      <nav className="mt-4 flex flex-wrap gap-2" aria-label="Periodo">
        {PERIODI_NOVITA.map((p) => (
          <Button
            key={p.giorni}
            variant={p.giorni === giorni ? "secondary" : "ghost"}
            size="sm"
            render={<Link href={`/novita?giorni=${p.giorni}`} aria-current={p.giorni === giorni ? "true" : undefined} />}
          >
            {p.etichetta}
          </Button>
        ))}
      </nav>

      {novita.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">Nessuna novità negli ultimi {giorni} giorni.</p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y">
          {novita.map((n) => (
            <li
              key={`${n.tipo}-${n.tipo === "notizia" ? n.notiziaId : n.attoId}-${n.data}-${n.tipo === "stato" ? n.stato : ""}`}
              className="flex flex-wrap items-start justify-between gap-3 py-3"
            >
              <div className="flex min-w-0 flex-col gap-1.5">
                <Voce n={n} />
              </div>
              <time dateTime={n.data} className="text-sm text-muted-foreground">
                {n.data}
              </time>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
