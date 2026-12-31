// Ricerca per Tema: cerca sul web, fuori dalle Fonti censite, norme e Notizie
// su un Tema monitorato (ADR 0002). Stessa pipeline della Ricerca per Fonte:
// il risultato torna dal webhook di elaboraWebhook (src/lib/ricerca-fonte.ts),
// che per una Ricerca senza Fonte non cambia mai lo Stato di un Atto.
// Vocabolario: vedi GLOSSARY.md

import { VERSIONE_OUTPUT, schemaOutputParallel } from "./output-ricerca";
import type { RichiestaTaskRun } from "./parallel";
import {
  ATTI_CITATI,
  type DipendenzeRicerca,
  type EsitoAvvio,
  PROCESSORE,
  type RicercaRegistrata,
  SOLO_NORMATIVA,
  type SettoreConDescrizione,
  type TemaAmbito,
  avviaRun,
  finestraRicerca,
  righeCatalogo,
} from "./ricerca-fonte";

// Un Tema monitorato, con la descrizione («Comprende… Esclude…») che delimita
// cosa cercare.
export type TemaDaCercare = { id: number; nome: string; descrizione: string };

function istruzioniTema(
  tema: TemaDaCercare,
  dal: string,
  settori: readonly SettoreConDescrizione[],
  ambito: readonly TemaAmbito[],
  fonti: readonly string[],
): string {
  const cosa = `Cerca sul web normativa di sostenibilità dell'Unione europea o italiana sul tema «${tema.nome}»${tema.descrizione ? ` (${tema.descrizione})` : ""}`;
  return [
    `Sei un analista di normativa di sostenibilità (ESG) per un team di consulenza italiano.`,
    `${cosa}: proposte, direttive, regolamenti, decisioni, leggi, decreti, disegni di legge, il loro iter, recepimenti, rinvii e modifiche, pubblicati dal ${dal} a oggi. Non c'è un sito da esaminare: usa qualsiasi sito attendibile, tranne i siti già monitorati a parte${fonti.length > 0 ? ` (${fonti.join(", ")})` : ""}: non riportare i loro contenuti.`,
    `Per ogni articolo o pagina trovata, in pubblicata_da scrivi sempre il nome del sito o dell'editore che l'ha pubblicata.`,
    SOLO_NORMATIVA,
    `Ignora anche gli atti di esecuzione di routine che riguardano una singola sostanza, un singolo prodotto o una singola autorizzazione: non ne fare né una Notizia né un atto candidato. Restano di interesse gli atti generali (regolamenti e direttive quadro).`,
    ATTI_CITATI,
    `Elenca in atti_candidati solo gli atti normativi con identificativo ufficiale che sono l'oggetto di almeno un articolo, mai quelli soltanto citati come contesto, ognuno una sola volta, con lo Stato così come lo riportano le pagine trovate. In da_notizia metti l'URL dell'articolo da cui hai preso i dati. Se due pagine sono in disaccordo su un dato, descrivi il disaccordo in discrepanze. Non elencare gli atti abrogati.`,
    `Lascia vuoto cambi_di_stato: questa Ricerca non cambia lo Stato degli atti già noti.`,
    // L'ambito è il Tema stesso: niente elenco dell'ambito.
    ...righeCatalogo(settori, ambito),
  ].join("\n");
}

// Avvia su Parallel una Ricerca per Tema già registrata in corso. Nessun
// dominio è ristretto e nessuna Fonte è coinvolta: non c'è fonte_tipo nei
// metadati, quindi il webhook non applica cambi di Stato.
export async function avviaRicercaPerTema(
  tema: TemaDaCercare,
  ricerca: RicercaRegistrata,
  deps: DipendenzeRicerca,
): Promise<EsitoAvvio> {
  const [ultimaRiuscita, settori, ambito, fonti] = await Promise.all([
    deps.archivio.ultimaRicercaRiuscitaPerTema(tema.id),
    deps.archivio.settoriCatalogo(),
    deps.archivio.ambito(),
    deps.archivio.dominiFonti(),
  ]);
  const dal = finestraRicerca(ultimaRiuscita, ricerca.avviataIl);
  const richiesta: RichiestaTaskRun = {
    input: istruzioniTema(tema, dal, settori, ambito, fonti),
    processor: PROCESSORE,
    task_spec: { output_schema: { type: "json", json_schema: schemaOutputParallel() } },
    source_policy: { after_date: dal },
    metadata: { tema_id: tema.id, tema_nome: tema.nome, versione_schema: VERSIONE_OUTPUT },
    webhook: { url: deps.urlWebhook, event_types: ["task_run.status"] },
  };
  return avviaRun(richiesta, ricerca, `il Tema ${tema.id}`, deps);
}
