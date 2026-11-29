import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Caricamento } from "@/app/caricamento";
import { attoDaParams } from "../trova-da-params";
import { Bot, TriangleAlert } from "lucide-react";
import { motiviDiControllo } from "@/lib/avviso-di-conferma";
import { separaAvvisoAgente } from "@/lib/avviso-agente";
import { etichettaGiurisdizione, etichettaStato, etichettaTipoAtto } from "@/lib/etichette";
import { costruisciPercorso } from "@/lib/percorso-stato";
import { BannerControllo } from "./banner-controllo";
import { AttiCollegati, InSintesi, NotizieCollegate, SettoriETemi } from "./colonna-laterale";
import { ClientiToccati } from "./clienti-toccati";
import { CriteriDiApplicabilita } from "./criteri";
import { PercorsoDelloStato } from "./percorso-stato";
import { EliminaAtto } from "../elimina-atto";

export const metadata = { title: "Atto normativo · Monitoraggio ESG" };

export default function SchedaAttoPage(props: PageProps<"/normative/[id]">) {
  return (
    <Suspense fallback={<Caricamento />}>
      <Scheda params={props.params} />
    </Suspense>
  );
}

const pillola = "bg-background text-[11px] font-bold tracking-wide text-primary uppercase";

async function Scheda({ params }: { params: Promise<{ id: string }> }) {
  const atto = await attoDaParams(params);
  const { avviso, testo } = separaAvvisoAgente(atto.summary);
  const percorso = costruisciPercorso(atto.stato, atto.storico);
  const motivi = motiviDiControllo(atto, new Date());

  return (
    <div className="-mx-6 -mt-6">
      <header className="bg-cielo px-6 pt-6 pb-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-5">
          <Link href="/normative" className="flex w-fit items-center gap-1 text-sm font-bold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <ChevronLeft aria-hidden className="size-4" />
            Normative
          </Link>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <ul className="flex flex-wrap gap-2" aria-label="Caratteristiche dell'Atto">
              <li><Badge className={pillola}>{etichettaGiurisdizione[atto.giurisdizione]}</Badge></li>
              <li><Badge className={pillola}>{etichettaTipoAtto[atto.tipo]}</Badge></li>
              <li><Badge className="text-[11px] tracking-wide uppercase">{etichettaStato[atto.stato]}</Badge></li>
              {atto.provenienzaContenuti === "agente" && (
                <li>
                  <Badge variant="outline" className="border-dashed border-primary bg-background/50 text-[11px] tracking-wide text-primary uppercase">
                    Generato dall&apos;agente
                  </Badge>
                </li>
              )}
              {atto.nonRilevante && <li><Badge variant="destructive" className="text-[11px] tracking-wide uppercase">Non rilevante</Badge></li>}
            </ul>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="rounded-full bg-background" render={<Link href={`/normative/${atto.id}/modifica`} />}>
                Modifica
              </Button>
              <EliminaAtto id={atto.id} titolo={atto.titolo} />
            </div>
          </div>

          <h1 className="font-serif-titolo max-w-4xl text-4xl leading-tight font-bold text-primary sm:text-5xl">
            {atto.titolo}
          </h1>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span>
              Identificativo:{" "}
              {atto.identificativoUfficiale ? (
                <strong>{atto.identificativoUfficiale}</strong>
              ) : (
                <span className="text-muted-foreground">non indicato</span>
              )}
            </span>
            {atto.urlTesto && (
              <a href={atto.urlTesto} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                Testo ufficiale
                <ExternalLink aria-hidden className="size-3.5" />
              </a>
            )}
          </p>

          {motivi && <BannerControllo attoId={atto.id} motivi={motivi} />}
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-6 py-8">
        <PercorsoDelloStato percorso={percorso} confermatoIl={atto.statoConfermatoIl} />

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-10">
            <section aria-labelledby="titolo-riepilogo">
              <h2 id="titolo-riepilogo" className="text-2xl font-bold text-primary">Riepilogo</h2>
              {avviso && (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {avviso.daNotizia && (
                    <div className="flex gap-3 rounded-2xl border-2 border-primary p-4">
                      <Bot aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                      <div className="text-sm">
                        <p className="font-bold">Dati presi da un articolo</p>
                        <p className="mt-1">
                          L&apos;agente ha ricavato titolo e Stato da{" "}
                          <a href={avviso.daNotizia} target="_blank" rel="noreferrer" className="font-bold text-primary underline">
                            questo articolo
                          </a>
                          . Controllali sul testo ufficiale.
                        </p>
                      </div>
                    </div>
                  )}
                  {avviso.discrepanze.length > 0 && (
                    <div className="flex gap-3 rounded-2xl bg-pesca p-4">
                      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-arancio-testo" />
                      <div className="text-sm">
                        <p className="font-bold">Gli articoli non concordano</p>
                        <ul className="mt-1 list-disc pl-4">
                          {avviso.discrepanze.map((d) => (
                            <li key={d}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {testo ? (
                <p className="mt-5 max-w-prose text-lg leading-relaxed whitespace-pre-line">{testo}</p>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">Nessun riepilogo.</p>
              )}
            </section>

            <CriteriDiApplicabilita soglie={atto.criteriSoglie} testo={atto.criteriTesto} confermati={atto.criteriConfermati} />

            <Suspense fallback={<Caricamento />}>
              <ClientiToccati atto={atto} />
            </Suspense>
          </div>

          <aside className="flex flex-col gap-6">
            <InSintesi
              stato={atto.stato}
              percorso={percorso}
              tipo={atto.tipo}
              recepimentoEntro={atto.recepimentoEntro}
              provenienza={atto.provenienzaContenuti}
              scopertoDa={atto.fonteScopertaNome}
            />
            <SettoriETemi tuttiISettori={atto.tuttiISettori} settori={atto.settori} temi={atto.temi} />
            <AttiCollegati relazioni={atto.relazioni} />
            <NotizieCollegate
              notizie={atto.notizie.map((n) => ({
                ...n,
                daControllare: motivi?.notizie.some((m) => m.id === n.id) ?? false,
              }))}
            />
          </aside>
        </div>
      </div>
    </div>
  );
}
