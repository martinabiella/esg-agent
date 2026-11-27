// Ricerca per Tema: cerca sul web, fuori dalle Fonti censite, norme e Notizie
// su un Tema o in generale (ADR 0002). Stessa pipeline della Ricerca per Fonte:
// il risultato torna dal webhook di elaboraWebhook (src/lib/ricerca-fonte.ts),
// che per una Ricerca senza Fonte non cambia mai lo Stato di un Atto.
// Vocabolario: vedi GLOSSARY.md

import { VERSIONE_OUTPUT, schemaOutputParallel } from "./output-ricerca";
import type { RichiestaTaskRun } from "./parallel";
import {
  type ArchivioRicerche,
  type DipendenzeRicerca,
  type EsitoAvvio,
  PROCESSORE,
  type RicercaRegistrata,
  type SettoreConDescrizione,
  avviaRun,
  finestraRicerca,
  righeAmbito,
  righeCatalogo,
} from "./ricerca-fonte";

// Un Tema esistente, oppure la Ricerca generale (nuova normativa di
// sostenibilità UE e italiana in discussione o appena pubblicata).
export type SoggettoRicerca = { tipo: "tema"; id: number; nome: string } | { tipo: "generale" };

export const NOME_RICERCA_GENERALE = "generale";

const etichetta = (s: SoggettoRicerca) => (s.tipo === "tema" ? `il Tema ${s.id}` : "la Ricerca generale");

function istruzioniTema(
  soggetto: SoggettoRicerca,
  dal: string,
  settori: readonly SettoreConDescrizione[],
  temi: readonly string[],
  ambito: readonly string[],
): string {
  const cosa =
    soggetto.tipo === "tema"
      ? `Cerca sul web normativa di sostenibilità dell'Unione europea o italiana sul tema «${soggetto.nome}»`
      : `Cerca sul web nuova normativa di sostenibilità dell'Unione europea e italiana in discussione o appena pubblicata`;
  return [
    `Sei un analista di normativa di sostenibilità (ESG) per un team di consulenza italiano.`,
    `${cosa}: proposte, direttive, regolamenti, decisioni, leggi, decreti, disegni di legge, il loro iter, recepimenti, rinvii e modifiche, pubblicati dal ${dal} a oggi. Non c'è un sito da esaminare: usa qualsiasi sito attendibile.`,
    `Per ogni articolo o pagina trovata, in pubblicata_da scrivi sempre il nome del sito o dell'editore che l'ha pubblicata.`,
    `Ignora i contenuti che non riguardano normativa di sostenibilità.`,
    `Ignora anche gli atti di esecuzione di routine che riguardano una singola sostanza, un singolo prodotto o una singola autorizzazione: non ne fare né una Notizia né un atto candidato. Restano di interesse gli atti generali (regolamenti e direttive quadro).`,
    `Per ogni articolo riporta gli atti normativi citati con il loro identificativo ufficiale (CELEX, COM, numero e anno), anche se l'articolo non lo scrive, purché tu ne sia certo. Non riportare come atti rapporti, consultazioni o documenti di lavoro.`,
    `Elenca in atti_candidati ogni atto normativo con identificativo ufficiale citato negli articoli, una sola volta, con lo Stato così come lo riportano le pagine trovate. In da_notizia metti l'URL dell'articolo da cui hai preso i dati. Se due pagine sono in disaccordo su un dato, descrivi il disaccordo in discrepanze. Non elencare gli atti abrogati.`,
    `Lascia vuoto cambi_di_stato: questa Ricerca non cambia lo Stato degli atti già noti.`,
    // Il Tema monitorato è già il suo ambito; la Ricerca generale resta dentro l'ambito.
    ...(soggetto.tipo === "generale" ? righeAmbito(ambito) : []),
    ...righeCatalogo(settori, temi),
  ].join("\n");
}

// Avvia su Parallel una Ricerca per Tema già registrata in corso. Nessun
// dominio è ristretto e nessuna Fonte è coinvolta: non c'è fonte_tipo nei
// metadati, quindi il webhook non applica cambi di Stato.
export async function avviaRicercaPerTema(
  soggetto: SoggettoRicerca,
  ricerca: RicercaRegistrata,
  deps: DipendenzeRicerca,
): Promise<EsitoAvvio> {
  const [ultimaRiuscita, settori, temi, ambito] = await Promise.all([
    deps.archivio.ultimaRicercaRiuscitaPerTema(soggetto.tipo === "tema" ? soggetto.id : null),
    deps.archivio.settoriCatalogo(),
    deps.archivio.nomiTemi(),
    deps.archivio.ambito(),
  ]);
  const dal = finestraRicerca(ultimaRiuscita, ricerca.avviataIl);
  const richiesta: RichiestaTaskRun = {
    input: istruzioniTema(soggetto, dal, settori, temi, ambito),
    processor: PROCESSORE,
    task_spec: { output_schema: { type: "json", json_schema: schemaOutputParallel() } },
    source_policy: { after_date: dal },
    metadata: {
      ...(soggetto.tipo === "tema" ? { tema_id: soggetto.id, tema_nome: soggetto.nome } : { tema_nome: NOME_RICERCA_GENERALE }),
      versione_schema: VERSIONE_OUTPUT,
    },
    webhook: { url: deps.urlWebhook, event_types: ["task_run.status"] },
  };
  return avviaRun(richiesta, ricerca, etichetta(soggetto), deps);
}

export type TemaDaCercare = { id: number; nome: string };

export interface ArchivioRicerchePerTema extends ArchivioRicerche {
  // Solo i Temi monitorati.
  temiDaCercare(): Promise<TemaDaCercare[]>;
  // Registra le Ricerche per Tema in corso, tutte con lo stesso avviata_il;
  // null = la Ricerca generale. Restituisce l'id di ciascuna.
  registraRicerchePerTema(
    avviataIl: Date,
    temaIds: (number | null)[],
  ): Promise<{ temaId: number | null; ricercaId: number }[]>;
}

export type DipendenzeRicerchePerTema = Omit<DipendenzeRicerca, "archivio"> & { archivio: ArchivioRicerchePerTema };

export type EsitoAvvioPerTema = { avviate: number; fallite: number };

const ERRORE_IMPREVISTO = "Errore imprevisto: la Ricerca non è partita.";

// Una Ricerca per ciascun Tema esistente più quella generale (N+1). Un Tema
// nuovo entra da solo. Una dopo l'altra: l'errore di una non ferma le altre.
export async function avviaRicerchePerTema(deps: DipendenzeRicerchePerTema): Promise<EsitoAvvioPerTema> {
  void deps.urlWebhook;
  const avviataIl = deps.ora();
  const temi = await deps.archivio.temiDaCercare();
  const registrate = await deps.archivio.registraRicerchePerTema(avviataIl, [...temi.map((t) => t.id), null]);
  let fallite = 0;
  for (const { temaId, ricercaId } of registrate) {
    const tema = temaId === null ? undefined : temi.find((t) => t.id === temaId);
    const soggetto: SoggettoRicerca = tema ? { tipo: "tema", ...tema } : { tipo: "generale" };
    try {
      const avvio = await avviaRicercaPerTema(soggetto, { id: ricercaId, avviataIl }, deps);
      if (avvio.esito === "fallita") fallite++;
    } catch (e) {
      console.error(`Ricerca ${ricercaId} per ${etichetta(soggetto)} non avviata`, e);
      fallite++;
      await deps.archivio.segnaFallita(ricercaId, ERRORE_IMPREVISTO).catch((errore: unknown) => {
        console.error(`Ricerca ${ricercaId} non segnata come fallita`, errore);
      });
    }
  }
  return { avviate: registrate.length - fallite, fallite };
}
