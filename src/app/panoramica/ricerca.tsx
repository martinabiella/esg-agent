import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cercaAttiENotizie } from "@/db/ricerca";
import { etichettaGiurisdizione, etichettaStato } from "@/lib/etichette";
import { dataCompleta } from "@/lib/panoramica";

// Un modulo GET: la ricerca sta nell'indirizzo, quindi funziona anche senza JavaScript e si può condividere.
export function BarraRicerca({ testo }: { testo: string | null }) {
  return (
    <form action="/" role="search" className="flex w-full max-w-md items-center gap-2">
      <div className="relative flex-1">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          name="q"
          defaultValue={testo ?? ""}
          maxLength={100}
          placeholder="Cerca un Atto o una Notizia"
          aria-label="Cerca un Atto o una Notizia"
          className="h-10 rounded-full bg-background pl-9"
        />
      </div>
      <Button type="submit" className="h-10 rounded-full px-5">Cerca</Button>
    </form>
  );
}

export async function RisultatiRicerca({ testo }: { testo: string }) {
  const { atti, notizie } = await cercaAttiENotizie(testo);
  const nessuno = atti.length === 0 && notizie.length === 0;
  return (
    <section aria-labelledby="titolo-risultati">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titolo-risultati" className="text-2xl font-bold text-primary">
          Risultati per «{testo}»
        </h2>
        <Link href="/" className="text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          Torna alla panoramica
        </Link>
      </div>
      {nessuno && (
        <p className="mt-6 rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
          Nessun Atto o Notizia contiene «{testo}».
        </p>
      )}
      {atti.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-bold tracking-wide uppercase">Atti ({atti.length})</h3>
          <ul className="mt-2 divide-y rounded-2xl border bg-card">
            {atti.map((a) => (
              <li key={a.id} className="p-4">
                <Link href={`/normative/${a.id}`} className="font-serif-titolo text-lg font-bold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  {a.titolo}
                </Link>
                <p className="mt-1 text-sm text-muted-foreground">
                  {etichettaStato[a.stato as keyof typeof etichettaStato] ?? a.stato},{" "}
                  {etichettaGiurisdizione[a.giurisdizione as keyof typeof etichettaGiurisdizione] ?? a.giurisdizione}
                  {a.identificativo && ` · ${a.identificativo}`}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
      {notizie.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-bold tracking-wide uppercase">Notizie ({notizie.length})</h3>
          <ul className="mt-2 divide-y rounded-2xl border bg-card">
            {notizie.map((n) => (
              <li key={n.id} className="p-4">
                <Link href={`/notizie?notizia=${n.id}`} className="font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  {n.titolo}
                </Link>
                <p className="mt-1 text-sm text-muted-foreground">
                  {n.fonte}
                  {n.data && `, ${dataCompleta(n.data)}`}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
