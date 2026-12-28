// Quali candidati Atto proposti dall'agente diventano Atti del catalogo. Pura:
// la scrittura atomica sta in src/db/ricerche.ts. Riusa la deduplica di
// atto-citato.ts e le regole di validaAtto, le stesse della creazione manuale.
// Vocabolario: vedi GLOSSARY.md

import { type CriteriSoglie, validaAtto } from "./atto";
import { type AttoCatalogo, type AttoCitato, chiaveAtto, chiaveTitoloAtto, trovaAttoCitato } from "./atto-citato";
import { componiSummaryAgente } from "./avviso-agente";
import type { AttoCandidato } from "./output-ricerca";
import type { GiurisdizioneAtto, TipoAtto } from "./tipi-atto";

const MAX_TEMI = 5;
// Una Ricerca non riempie il catalogo: i candidati oltre il tetto si scartano
// (restano la Notizia e il suo flag), li riprenderà una Ricerca successiva.
const MAX_ATTI_PER_RICERCA = 20;

export type SettoreCatalogo = { id: number; nome: string };

// Un Atto pronto per la scrittura: Provenienza «agente», Criteri non
// confermati e Stato non confermato li fissa la scrittura.
export type AttoDaCreare = {
  identificativoUfficiale: string;
  titolo: string;
  giurisdizione: GiurisdizioneAtto;
  tipo: TipoAtto;
  stato: AttoCandidato["stato"];
  summary: string;
  urlTesto: string | null;
  criteriTesto: string;
  criteriSoglie: CriteriSoglie | null;
  tuttiISettori: boolean;
  settori: number[];
  // Nomi dei Temi monitorati, scritti come nel catalogo: l'agente non crea Temi.
  temi: string[];
};

// Un candidato che l'agente ha proposto e non diventa Atto: il motivo va nel
// log del server, non alla UI.
export type CandidatoScartato = { posizione: number; titolo: string; motivo: string };

export type DecisioneAttiNuovi = { daCreare: AttoDaCreare[]; scartati: CandidatoScartato[] };

// Solo i Temi dell'elenco (i monitorati), con il nome del catalogo, senza
// doppioni: un nome che l'agente inventa si perde, non diventa un Tema.
function temiAmmessi(temi: readonly string[], ammessi: readonly string[]): string[] {
  const nomi = temi.flatMap((t) => ammessi.find((a) => a.toLowerCase() === t.trim().toLowerCase()) ?? []);
  return [...new Set(nomi)].slice(0, MAX_TEMI);
}

function idSettori(candidato: AttoCandidato, settori: readonly SettoreCatalogo[]): number[] {
  if (candidato.tuttiISettori) return [];
  const ids = candidato.settori.flatMap((nome) => {
    const chiave = chiaveTitoloAtto(nome);
    const trovato = settori.find((s) => chiaveTitoloAtto(s.nome) === chiave);
    return trovato ? [trovato.id] : [];
  });
  return [...new Set(ids)];
}

// Il candidato è l'Atto di cui parla almeno una di queste citazioni.
function eOggetto(candidato: AttoCandidato, identificativo: string, oggetti: readonly AttoCitato[]): boolean {
  const comeCatalogo: AttoCatalogo[] = [
    { id: 0, titolo: candidato.titolo, identificativoUfficiale: identificativo, giurisdizione: candidato.giurisdizione, nonRilevante: false },
  ];
  return oggetti.some((o) => trovaAttoCitato(o, comeCatalogo).esito === "collegato");
}

// Un candidato diventa Atto solo con un identificativo ufficiale, se il catalogo
// non lo ha già (nemmeno come Non rilevante), se è l'oggetto di almeno una
// Notizia (Atto oggetto: niente cascata dagli atti solo citati), se non è
// ambiguo e se supera validaAtto. Altrimenti non si crea nulla: resta la
// Notizia, col suo flag.
export function decidiAttiNuovi(
  candidati: readonly AttoCandidato[],
  atti: readonly AttoCatalogo[],
  settori: readonly SettoreCatalogo[],
  ora: Date,
  // Nomi dei Temi monitorati: gli unici che un Atto nuovo può ricevere.
  temi: readonly string[],
  // Gli atti citati dalle Notizie come loro oggetto.
  oggetti: readonly AttoCitato[],
): DecisioneAttiNuovi {
  const oggi = ora.toISOString().slice(0, 10);
  const daCreare: AttoDaCreare[] = [];
  const scartati: CandidatoScartato[] = [];
  const visti = new Set<string>();

  candidati.forEach((c, i) => {
    const scarta = (motivo: string) => scartati.push({ posizione: i + 1, titolo: c.titolo, motivo });
    const identificativo = c.identificativoUfficiale?.trim();
    if (!identificativo) return scarta("senza identificativo ufficiale");

    const chiave = chiaveAtto(identificativo, c.giurisdizione);
    // Un identificativo già deciso (Atto da creare, o già in catalogo) non si
    // riprova; uno scartato sì: un secondo candidato può essere valido.
    if (visti.has(chiave)) return;

    const esito = trovaAttoCitato(
      { identificativoUfficiale: identificativo, titolo: c.titolo, giurisdizione: c.giurisdizione },
      atti,
    );
    if (esito.esito === "collegato" || esito.esito === "non_rilevante") {
      visti.add(chiave);
      return;
    }
    if (!eOggetto(c, identificativo, oggetti)) return scarta("solo citato: non è l'oggetto di nessuna Notizia");
    if (esito.esito === "ambiguo") return scarta("il catalogo ha più Atti che potrebbero coincidere (ambiguo)");

    if (c.stato === "abrogato") return scarta("Atto già abrogato");
    const idDeiSettori = idSettori(c, settori);
    if (daCreare.length >= MAX_ATTI_PER_RICERCA) {
      return scarta(`oltre il tetto di ${MAX_ATTI_PER_RICERCA} Atti nuovi per Ricerca`);
    }

    const validato = validaAtto({
      titolo: c.titolo,
      identificativoUfficiale: identificativo,
      giurisdizione: c.giurisdizione,
      tipo: c.tipo,
      stato: c.stato,
      // Lo Stato dell'agente non entra nello storico: la data serve solo a validaAtto.
      dataStato: oggi,
      summary: componiSummaryAgente(c.summary, { daNotizia: c.daNotizia, discrepanze: c.discrepanze }),
      urlTesto: c.urlTesto ?? "",
      criteriTesto: c.criteriTesto,
      soglie: c.soglie,
      tuttiISettori: c.tuttiISettori,
      settori: idDeiSettori.map(String),
      temi: [],
    });
    if (!validato.ok) return scarta(Object.values(validato.errori).join(" "));

    const v = validato.valori;
    visti.add(chiave);
    daCreare.push({
      identificativoUfficiale: identificativo,
      titolo: v.titolo,
      giurisdizione: v.giurisdizione,
      tipo: v.tipo,
      stato: v.stato,
      summary: v.summary,
      urlTesto: v.urlTesto,
      criteriTesto: v.criteriTesto,
      criteriSoglie: v.criteriSoglie,
      tuttiISettori: v.tuttiISettori,
      settori: v.settori,
      temi: temiAmmessi(c.temi, temi),
    });
  });
  return { daCreare, scartati };
}
