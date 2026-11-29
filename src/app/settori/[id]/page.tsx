import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Caricamento } from "@/app/caricamento";
import { BarraFasi } from "@/app/panoramica/barra-fasi";
import { attiDelSettore } from "@/db/atti";
import { clientiDelSettore } from "@/db/clienti";
import { settoreDaParams } from "../trova-da-params";
import { Esito } from "../esito";
import { EliminaSettore } from "../elimina-settore";
import { TondoSettore } from "../icona-settore";
import { etichettaGiurisdizione, etichettaStato, etichettaTipoAtto } from "@/lib/etichette";

export default function SchedaSettorePage(props: PageProps<"/settori/[id]">) {
  return (
    <Suspense fallback={<Caricamento />}>
      <Scheda params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Scheda({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const settore = await settoreDaParams(params);
  const id = settore.id;
  const [atti, clienti, { esito }] = await Promise.all([attiDelSettore(id), clientiDelSettore(id), searchParams]);

  return (
    <div className="-mx-6 -mt-6">
      <header className="bg-cielo px-6 pt-6 pb-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-5">
          <Link href="/settori" className="flex w-fit items-center gap-1 text-sm font-bold text-primary hover:underline">
            <ChevronLeft aria-hidden className="size-4" />
            Settori
          </Link>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-5">
              <TondoSettore nome={settore.nome} className="size-16 bg-background" />
              <div>
                <h1 className="font-serif-titolo text-4xl leading-tight font-bold text-primary sm:text-5xl">{settore.nome}</h1>
                {settore.descrizione && <p className="mt-3 max-w-2xl text-base">{settore.descrizione}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="rounded-full bg-background" render={<Link href={`/settori/${id}/modifica`} />}>
                Modifica
              </Button>
              <EliminaSettore id={id} nome={settore.nome} />
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-6 py-8">
        <Esito esito={esito} />

        <section aria-labelledby="normative-settore">
          <h2 id="normative-settore" className="text-2xl font-bold text-primary">
            Normative che riguardano il Settore <span className="text-muted-foreground">({atti.length})</span>
          </h2>
          {atti.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Nessun Atto normativo collegato.</p>
          ) : (
            <ul className="mt-4 divide-y rounded-2xl border bg-card">
              {atti.map((atto) => (
                <li key={atto.id} className="relative grid items-center gap-3 p-4 hover:bg-muted/40 md:grid-cols-[minmax(0,1fr)_9rem]">
                  <div className="min-w-0">
                    <Link
                      href={`/normative/${atto.id}`}
                      className="font-serif-titolo line-clamp-2 text-lg leading-snug font-bold text-primary after:absolute after:inset-0 hover:underline focus-visible:underline"
                    >
                      {atto.titolo}
                    </Link>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {etichettaTipoAtto[atto.tipo]} {etichettaGiurisdizione[atto.giurisdizione]}
                      {atto.tuttiISettori && (
                        <Badge variant="secondary" className="ml-2 bg-cielo text-primary">Tutti i Settori</Badge>
                      )}
                    </p>
                  </div>
                  <div>
                    <BarraFasi stato={atto.stato} />
                    <p className="mt-1.5 text-sm font-bold">{etichettaStato[atto.stato]}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="clienti-settore">
          <h2 id="clienti-settore" className="text-2xl font-bold text-primary">
            Clienti che operano nel Settore <span className="text-muted-foreground">({clienti.length})</span>
          </h2>
          {clienti.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Nessun Cliente opera in questo Settore.</p>
          ) : (
            <ul className="mt-4 divide-y rounded-2xl border bg-card">
              {clienti.map((cliente) => (
                <li key={cliente.id} className="relative p-4 hover:bg-muted/40">
                  <Link
                    href={{ pathname: "/clienti", query: { cliente: cliente.id } }}
                    className="font-bold after:absolute after:inset-0 hover:underline focus-visible:underline"
                  >
                    {cliente.ragioneSociale}
                  </Link>
                  <p className="mt-0.5 text-sm text-muted-foreground">{cliente.attivitaSpecifica}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
