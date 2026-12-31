// Ricerca di iter: parte dall'elenco degli Atti seguiti, non dai siti (ADR 0005).
// Una Ricerca per Giurisdizione, divisa in gruppi se l'elenco è lungo. Stessa
// pipeline delle Ricerche per Fonte ufficiale: il risultato torna dal webhook di
// elaboraWebhook (src/lib/ricerca-fonte.ts), che applica i cambi di Stato ma non
// salva Notizie né Atti nuovi.
// Vocabolario: vedi GLOSSARY.md

import { VERSIONE_OUTPUT, schemaOutputParallel } from "./output-ricerca";
import type { RichiestaTaskRun } from "./parallel";
import {
  type DipendenzeRicerca,
  type EsitoAvvio,
  PROCESSORE,
  type RicercaRegistrata,
  avviaRun,
} from "./ricerca-fonte";
import type { GiurisdizioneAtto } from "./tipi-atto";

export const GIURISDIZIONI_ITER: readonly GiurisdizioneAtto[] = ["italia", "ue"];

// Atti per Ricerca: oltre, un solo run perde pezzi per lunghezza dell'elenco.
export const GRUPPO_MAX = 15;

// Gli unici siti consultati: quelli ufficiali dell'iter.
export const DOMINI_ITER: Record<GiurisdizioneAtto, readonly string[]> = {
  italia: ["camera.it", "senato.it", "gazzettaufficiale.it", "normattiva.it"],
  ue: ["oeil.europarl.europa.eu", "eur-lex.europa.eu"],
};

// Stati degli Atti seguiti: quelli in cui l'iter è ancora aperto o appena chiuso.
export const STATI_SEGUITI = ["proposta", "in_discussione", "approvato"] as const;

export type AttoSeguito = {
  id: number;
  giurisdizione: GiurisdizioneAtto;
  identificativo: string;
  titolo: string;
  stato: (typeof STATI_SEGUITI)[number];
  // Data dell'ultima voce dello storico; null se lo storico è vuoto.
  ultimaDataStato: string | null;
};

// Un gruppo di Atti di una Giurisdizione: una Ricerca. `numero` parte da 1.
export type IterDaCercare = { giurisdizione: GiurisdizioneAtto; numero: number; atti: AttoSeguito[] };
export type IterDaControllare = IterDaCercare & { ultimaPartitaIl: Date | null };

// Divide gli Atti seguiti in gruppi per Giurisdizione, in ordine di id: finché
// l'elenco non cambia, i gruppi sono gli stessi da una settimana all'altra. Gli
// Atti senza identificativo ufficiale sono esclusi: senza, il risultato non
// saprebbe a quale Atto riferirsi.
export function gruppiIter(atti: readonly AttoSeguito[], max = GRUPPO_MAX): IterDaCercare[] {
  return GIURISDIZIONI_ITER.flatMap((giurisdizione) => {
    const suoi = atti
      .filter((a) => a.giurisdizione === giurisdizione && a.identificativo.trim() !== "")
      .sort((a, b) => a.id - b.id);
    return Array.from({ length: Math.ceil(suoi.length / max) }, (_, i) => ({
      giurisdizione,
      numero: i + 1,
      atti: suoi.slice(i * max, (i + 1) * max),
    }));
  });
}

const NOME_GIURISDIZIONE: Record<GiurisdizioneAtto, string> = { italia: "italiana", ue: "dell'Unione europea" };
export const ETICHETTA_GIURISDIZIONE: Record<GiurisdizioneAtto, string> = { italia: "Italia", ue: "UE" };

export function istruzioniIter(iter: IterDaCercare): string {
  const domini = DOMINI_ITER[iter.giurisdizione];
  return [
    `Sei un analista di normativa di sostenibilità (ESG) per un team di consulenza italiano.`,
    `Qui sotto c'è l'elenco di atti normativi ${NOME_GIURISDIZIONE[iter.giurisdizione]} che il team segue, ognuno con lo stato che ha oggi nel nostro catalogo e la data dell'ultimo cambio registrato. Per ogni atto verifica a che punto è l'iter oggi, consultando solo questi siti ufficiali: ${domini.join(", ")}.`,
    `Non cercare notizie né altri atti: l'elenco è chiuso. Lascia vuoto notizie.`,
    `In cambi_di_stato riporta ogni atto dell'elenco il cui stato è cambiato rispetto a quello indicato, con il nuovo stato, la data del cambio e l'identificativo ufficiale dell'elenco. Non indovinare: solo cambi che il sito ufficiale afferma, datati, e successivi alla data dell'ultimo cambio registrato. Se l'atto è stato abrogato, riportalo qui.`,
    `Per gli atti il cui stato è ancora quello indicato, elencali in atti_candidati con quello stato (è una conferma): basta il minimo, con il riassunto in una frase e gli altri campi vuoti o generici. Non elencare in atti_candidati atti che non sono nell'elenco, e non confermare un atto di cui non hai trovato una pagina ufficiale.`,
    `Stati possibili: proposta, in_discussione, approvato, in_vigore, modificato, abrogato.`,
    `Atti da verificare:`,
    ...iter.atti.map(
      (a) =>
        `- ${a.identificativo}: ${a.titolo}. Stato attuale: ${a.stato}${a.ultimaDataStato ? `, dal ${a.ultimaDataStato}` : ", senza data registrata"}.`,
    ),
  ].join("\n");
}

// Avvia su Parallel una Ricerca di iter già registrata in corso. Il tipo di
// Fonte nei metadati è «ufficiale»: è ciò che fa applicare i cambi di Stato al
// webhook. iter_giurisdizione dice al webhook di non salvare Notizie né Atti.
export async function avviaRicercaPerIter(
  iter: IterDaCercare,
  ricerca: RicercaRegistrata,
  deps: DipendenzeRicerca,
): Promise<EsitoAvvio> {
  const richiesta: RichiestaTaskRun = {
    input: istruzioniIter(iter),
    processor: PROCESSORE,
    task_spec: { output_schema: { type: "json", json_schema: schemaOutputParallel() } },
    source_policy: { include_domains: [...DOMINI_ITER[iter.giurisdizione]] },
    metadata: {
      iter_giurisdizione: iter.giurisdizione,
      iter_gruppo: iter.numero,
      // Gli Atti dell'elenco: il webhook applica cambi e conferme solo a loro.
      iter_atti: iter.atti.map((a) => a.id).join(","),
      fonte_tipo: "ufficiale",
      versione_schema: VERSIONE_OUTPUT,
    },
    webhook: { url: deps.urlWebhook, event_types: ["task_run.status"] },
  };
  return avviaRun(richiesta, ricerca, `l'iter ${iter.giurisdizione} ${iter.numero}`, deps);
}
