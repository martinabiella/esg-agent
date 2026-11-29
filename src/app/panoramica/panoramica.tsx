import Link from "next/link";
import { io } from "next/cache";
import { panoramica } from "@/db/panoramica";
import { ultimaVisitaPanoramica } from "@/db/visita-panoramica";
import { ultimaEsecuzione } from "@/db/ricerche";
import { esitoEsecuzione } from "@/lib/esecuzione";
import { cn } from "@/lib/utils";
import {
  dataEsteso,
  etichettaPeriodo,
  intervalloPeriodo,
  partiTitolo,
  periodoDaParams,
  prossimaEsecuzione,
  sottotitoloPanoramica,
  type Periodo,
} from "@/lib/panoramica";
import { pulisciRicerca } from "@/lib/ricerca";
import { utenteRichiesto } from "@/lib/auth";
import { CardAtto } from "./card-atto";
import { InArrivo, PossibiliNuoveNormative } from "./colonna-laterale";
import { BarraRicerca, RisultatiRicerca } from "./ricerca";
import { RiquadroAgente, type RiepilogoAgente } from "./riquadro-agente";
import { RegistraVisita } from "./registra-visita";

type Params = Record<string, string | string[] | undefined>;

function temaDaParams(valore: string | string[] | undefined): number | null {
  const n = typeof valore === "string" && /^\d+$/.test(valore) ? Number(valore) : NaN;
  return Number.isSafeInteger(n) ? n : null;
}

// Quante card mostrare per volta: la griglia parte corta e si allunga a richiesta.
const CARD_PER_VOLTA = 8;
const CARD_MASSIME = 200;

type Vista = { periodo: Periodo; tema: number | null; soloDaControllare: boolean; mostra: number };

function mostraDaParams(valore: string | string[] | undefined): number {
  const n = typeof valore === "string" && /^\d+$/.test(valore) ? Number(valore) : CARD_PER_VOLTA;
  return Math.min(Math.max(n, CARD_PER_VOLTA), CARD_MASSIME);
}

// Il filtro vive nell'indirizzo: la vista si può condividere e sopravvive al ricaricamento.
function indirizzo(vista: Vista, cambia: Partial<Vista> = {}): string {
  const v = { ...vista, mostra: CARD_PER_VOLTA, ...cambia };
  const q = new URLSearchParams();
  if (v.periodo !== "visita") q.set("periodo", v.periodo);
  if (v.tema !== null) q.set("tema", String(v.tema));
  if (v.soloDaControllare) q.set("vista", "controllare");
  if (v.mostra !== CARD_PER_VOLTA) q.set("mostra", String(v.mostra));
  const testo = q.toString();
  return testo ? `/?${testo}` : "/";
}

// La home: le Novità del periodo e l'Avviso di conferma nella stessa griglia, una card per Atto.
export async function Panoramica({ searchParams }: { searchParams: Promise<Params> }) {
  await io();
  const params = await searchParams;
  const periodo = periodoDaParams(params.periodo);
  const adesso = new Date();
  const utente = await utenteRichiesto();
  const ultimaVisita = await ultimaVisitaPanoramica(utente.id);
  const [dati, ultima] = await Promise.all([panoramica(periodo, adesso, ultimaVisita), ultimaEsecuzione()]);

  const ricerca = pulisciRicerca(params.q);
  const temaScelto = temaDaParams(params.tema);
  const tema = dati.temi.find((t) => t.id === temaScelto)?.id ?? null;
  const vista: Vista = {
    periodo,
    tema,
    soloDaControllare: params.vista === "controllare",
    mostra: mostraDaParams(params.mostra),
  };
  const perTema = tema === null ? dati.card : dati.card.filter((c) => c.temi.includes(tema));
  const nDaControllare = perTema.filter((c) => c.daControllare).length + (tema === null ? dati.notizieSenzaAtto.length : 0);
  // Prima ciò che aspetta una persona (l'ordinamento per impatto resta dentro ogni gruppo).
  const tutte = [...perTema].sort((a, b) => Number(b.daControllare) - Number(a.daControllare));
  const filtrate = vista.soloDaControllare ? tutte.filter((c) => c.daControllare) : tutte;
  const card = filtrate.slice(0, vista.mostra);
  const intervallo = intervalloPeriodo(periodo, adesso, ultimaVisita);
  const titolo = partiTitolo(dati.card.length, dati.clientiToccati);

  const riepilogo: RiepilogoAgente | null = ultima && {
    esito: esitoEsecuzione(ultima, adesso),
    notizie: ultima.ricerche.reduce((n, r) => n + r.notizieCreate, 0),
    attiNuovi: ultima.ricerche.reduce((n, r) => n + r.attiCreati, 0),
    fonti: ultima.ricerche.map((r) => r.esito === "completata"),
    prossima: dataEsteso(prossimaEsecuzione(adesso)),
  };

  return (
    <div className="-mx-6 -mt-6">
      <RegistraVisita />
      <header className="bg-cielo px-6 pt-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-bold">{etichettaPeriodo(periodo, intervallo)}</p>
              <h1 className="mt-2 text-4xl leading-tight font-bold text-primary sm:text-6xl">
                {titolo.resto ? (
                  <>
                    <span aria-hidden className="text-arancio">(</span>
                    {titolo.novita}
                    <span aria-hidden className="text-arancio">)</span> {titolo.resto}
                  </>
                ) : (
                  titolo.novita
                )}
              </h1>
              <p className="mt-3 max-w-xl text-base">
                {sottotitoloPanoramica(dati.daControllare)} I cambi di Stato vengono da Fonti ufficiali; le etichette
                tratteggiate segnalano contenuti da confermare.
              </p>
            </div>
            <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:items-end">
            <BarraRicerca testo={ricerca} />
            <nav aria-label="Periodo" className="flex self-start rounded-full bg-background p-1 text-sm font-semibold sm:self-end">
              {(["visita", "settimana", "mese"] as const).map((p) => (
                <Link
                  key={p}
                  href={indirizzo(vista, { periodo: p })}
                  aria-current={p === periodo ? "true" : undefined}
                  className={cn(
                    "rounded-full px-5 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    p === periodo ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {p === "visita" ? "Ultima visita" : p === "settimana" ? "Settimana" : "Mese"}
                </Link>
              ))}
            </nav>
            </div>
          </div>

          <nav aria-label="Filtra per Tema" className="-mb-px flex gap-1 overflow-x-auto">
            {dati.temi.map((t) => (
              <Link
                key={t.id ?? "tutti"}
                href={indirizzo(vista, { tema: t.id })}
                aria-current={t.id === tema ? "true" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-t-xl px-5 py-3 text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  t.id === tema ? "bg-background text-primary" : "bg-background/50 hover:bg-background/80",
                  t.conteggio === 0 && t.id !== tema && "text-foreground/60",
                )}
              >
                {t.nome}
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-bold",
                    t.id === null ? "bg-arancio text-foreground" : "bg-background",
                  )}
                >
                  {t.conteggio}
                </span>
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-8 px-6 py-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {ricerca ? (
          <RisultatiRicerca testo={ricerca} />
        ) : (
          <section aria-labelledby="titolo-novita">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="titolo-novita" className="text-2xl font-bold text-primary">Novità sugli Atti</h2>
              <nav aria-label="Quali Atti mostrare" className="flex rounded-full bg-muted p-1 text-sm font-semibold">
                {[
                  { solo: false, etichetta: `Tutti (${perTema.length})` },
                  { solo: true, etichetta: `Da controllare (${nDaControllare})` },
                ].map((o) => (
                  <Link
                    key={String(o.solo)}
                    href={indirizzo(vista, { soloDaControllare: o.solo })}
                    aria-current={o.solo === vista.soloDaControllare ? "true" : undefined}
                    className={cn(
                      "rounded-full px-4 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      o.solo === vista.soloDaControllare ? "bg-primary text-primary-foreground" : "hover:bg-background",
                    )}
                  >
                    {o.etichetta}
                  </Link>
                ))}
              </nav>
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Legenda">
              <li className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-primary" />Cambio di Stato</li>
              <li className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full border border-dashed border-primary" />Da confermare</li>
              <li className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-primary/15" />Nuovo Atto</li>
              <li className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-pesca" />Notizia</li>
            </ul>
            {card.length === 0 ? (
              <p className="mt-6 rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
                {dati.card.length === 0
                  ? "Nessuna novità in questo periodo e nulla da controllare."
                  : vista.soloDaControllare
                    ? "Niente da controllare: hai finito."
                    : "Nessuna novità per questo Tema."}
              </p>
            ) : (
              <ul className="mt-4 grid gap-4 md:grid-cols-2">
                {card.map((c) => (
                  <CardAtto key={c.attoId} card={c} />
                ))}
              </ul>
            )}
            {filtrate.length > card.length && (
              <div className="mt-6 flex flex-col items-center gap-2">
                <p className="text-sm text-muted-foreground">
                  Ne vedi {card.length} su {filtrate.length}.
                </p>
                <Link
                  href={indirizzo(vista, { mostra: vista.mostra + CARD_PER_VOLTA })}
                  scroll={false}
                  className="rounded-full border border-primary px-6 py-2 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Mostra altre {Math.min(CARD_PER_VOLTA, filtrate.length - card.length)}
                </Link>
              </div>
            )}
          </section>
        )}

        <aside className="flex flex-col gap-6">
          <RiquadroAgente riepilogo={riepilogo} />
          <PossibiliNuoveNormative notizie={dati.notizieSenzaAtto} />
          <InArrivo atti={dati.inArrivo} />
        </aside>
      </div>
    </div>
  );
}
