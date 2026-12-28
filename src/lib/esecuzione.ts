// Esecuzione: le Ricerche avviate insieme, dal cron del lunedì o dal pulsante
// «Avvia ricerca ora» della pagina Fonti (ADR 0002). Non ha una tabella: sono
// le Ricerche registrate con lo stesso avviata_il.
// Vocabolario: vedi GLOSSARY.md

import { TIPI_FONTE } from "./fonte";
import { type TemaDaCercare, avviaRicercaPerTema } from "./ricerca-tema";
import {
  type ArchivioRicerche,
  type DipendenzeRicerca,
  type EsitoRicerca,
  type FonteRicerca,
  type RicercaRegistrata,
  avviaRicercaPerFonte,
} from "./ricerca-fonte";

const UN_ORA_MS = 60 * 60 * 1000;

// Una Ricerca in corso da più di 2 ore non blocca nuove Esecuzioni ed è senza
// risposta: il processore "core" risponde di solito in pochi minuti. Resta però
// aperta, così un risultato in ritardo si salva lo stesso.
const ORE_BLOCCO = 2;
const inizioBlocco = (ora: Date) => new Date(ora.getTime() - ORE_BLOCCO * UN_ORA_MS);

// Dopo 48 ore dall'avvio la pagina Fonti mostra il ritardo. Solo le Ricerche
// rimaste senza run Parallel vengono chiuse; i tentativi di consegna del
// webhook decorrono dall'evento, non dall'avvio della Ricerca.
export const ORE_SCADENZA = 48;
// Neutro: la Ricerca può essere rimasta in corso anche senza che Parallel
// l'abbia mai ricevuta (per esempio se la funzione si è interrotta).
export const ERRORE_SCADUTA = "Il risultato della Ricerca non è mai arrivato.";

const ERRORE_IMPREVISTO = "Errore imprevisto: la Ricerca non è partita.";

// Tetto di Ricerche per Esecuzione, se TETTO_RICERCHE manca o non è valida:
// lascia spazio alle Fonti ufficiali, ai Temi e alla Ricerca generale, con
// margine per la crescita dell'elenco.
export const TETTO_PREDEFINITO = 20;

export function tettoRicerche(valore: string | undefined): number {
  const testo = valore?.trim() ?? "";
  if (/^\d+$/.test(testo) && Number(testo) > 0) return Number(testo);
  if (testo) console.warn(`TETTO_RICERCHE non valida (${JSON.stringify(valore)}): uso ${TETTO_PREDEFINITO}`);
  return TETTO_PREDEFINITO;
}

export type FonteDaControllare = FonteRicerca & {
  // Avvio dell'ultima Ricerca partita davvero (non saltata per tetto) dopo
  // l'ultimo cambio di URL; null se la Fonte non è mai partita.
  ultimaPartitaIl: Date | null;
};

// Una Ricerca candidata all'esecuzione: per Fonte, per Tema o la generale
// (che non ha un Tema). Riferimento, etichetta e priorità si ricavano una volta
// sola, qui; la distinzione resta nel soggetto, che serve solo all'avvio.
// ultimaPartitaIl: avvio dell'ultima Ricerca partita davvero (non saltata per
// tetto); null se non è mai partita. La generale è l'unica del suo gruppo: non
// ne ha bisogno.
export type TemaDaControllare = TemaDaCercare & { ultimaPartitaIl: Date | null };

export type RicercaCandidata = {
  riferimento: RiferimentoRicerca;
  etichetta: string;
  // Gruppo di priorità, più basso = prima.
  priorita: number;
  ultimaPartitaIl: Date | null;
  soggetto:
    | { genere: "fonte"; fonte: FonteDaControllare }
    | { genere: "tema"; tema: TemaDaControllare }
    | { genere: "generale" };
};

// Gruppi di priorità: Fonti ufficiali, Fonti editoriali, Ricerca generale, Temi.
const PRIORITA_GENERALE = TIPI_FONTE.length;
const PRIORITA_TEMA = TIPI_FONTE.length + 1;

export const candidataFonte = (fonte: FonteDaControllare): RicercaCandidata => ({
  riferimento: { tipo: "fonte", id: fonte.id },
  etichetta: `la Fonte ${fonte.id}`,
  priorita: TIPI_FONTE.indexOf(fonte.tipo),
  ultimaPartitaIl: fonte.ultimaPartitaIl,
  soggetto: { genere: "fonte", fonte },
});

export const candidataTema = (tema: TemaDaControllare): RicercaCandidata => ({
  riferimento: { tipo: "tema", id: tema.id },
  etichetta: `il Tema ${tema.id}`,
  priorita: PRIORITA_TEMA,
  ultimaPartitaIl: tema.ultimaPartitaIl,
  soggetto: { genere: "tema", tema },
});

export const candidataGenerale = (): RicercaCandidata => ({
  riferimento: { tipo: "generale" },
  etichetta: "la Ricerca generale",
  priorita: PRIORITA_GENERALE,
  ultimaPartitaIl: null,
  soggetto: { genere: "generale" },
});

export type SceltaRicerche = { daAvviare: RicercaCandidata[]; saltate: RicercaCandidata[] };

const ultimaPartita = (r: RicercaCandidata): number => r.ultimaPartitaIl?.getTime() ?? -Infinity;
const idRicerca = (r: RicercaCandidata): number => (r.riferimento.tipo === "generale" ? 0 : r.riferimento.id);

// A parità di gruppo, prima le Ricerche mai partite e poi quelle partite meno di
// recente: chi è saltato per tetto una settimana passa davanti la successiva.
export function scegliRicerche(ricerche: readonly RicercaCandidata[], tetto: number): SceltaRicerche {
  const ordinate = [...ricerche].sort(
    (a, b) => a.priorita - b.priorita || ultimaPartita(a) - ultimaPartita(b) || idRicerca(a) - idRicerca(b),
  );
  return { daAvviare: ordinate.slice(0, tetto), saltate: ordinate.slice(tetto) };
}

// ---- Avvio ----

// Come una Ricerca si registra: la Fonte o il Tema per id, oppure la generale.
export type RiferimentoRicerca = { tipo: "fonte" | "tema"; id: number } | { tipo: "generale" };

export type NuovaEsecuzione = {
  avviataIl: Date;
  daAvviare: RiferimentoRicerca[];
  saltate: RiferimentoRicerca[];
  // Solo le Ricerche in corso avviate dopo questo istante bloccano l'esecuzione.
  bloccanteDal: Date;
};

export type AperturaEsecuzione =
  | { esito: "aperta"; ricerche: { riferimento: RiferimentoRicerca; ricercaId: number }[] }
  // inCorsoDal: avvio dell'esecuzione in corso più recente.
  | { esito: "bloccata"; inCorsoDal: Date };

export interface ArchivioEsecuzioni extends ArchivioRicerche {
  fontiDaControllare(): Promise<FonteDaControllare[]>;
  // Solo i Temi monitorati.
  temiDaControllare(): Promise<TemaDaControllare[]>;
  // Atomica: se nessuna Ricerca avviata dopo bloccanteDal è ancora in corso,
  // registra le Ricerche dell'esecuzione, tutte con lo stesso avviata_il: in
  // corso senza run quelle da avviare, saltate per tetto le altre. Due avvii
  // contemporanei non aprono due esecuzioni.
  apriEsecuzione(esecuzione: NuovaEsecuzione): Promise<AperturaEsecuzione>;
  // Le Ricerche ancora in corso senza run Parallel avviate prima di
  // avviatePrima diventano fallite. Restituisce quante sono.
  chiudiRicercheScadute(avviatePrima: Date, errore: string): Promise<number>;
}

export type DipendenzeEsecuzione = Omit<DipendenzeRicerca, "archivio"> & {
  archivio: ArchivioEsecuzioni;
  tetto: number;
};

export type EsitoAvvioEsecuzione =
  | { esito: "avviata"; avviataIl: Date; avviate: number; fallite: number; saltate: number }
  | { esito: "gia_in_corso"; inCorsoDal: Date };

const stessoRiferimento = (a: RiferimentoRicerca, b: RiferimentoRicerca) =>
  a.tipo === b.tipo && (a.tipo === "generale" || (b.tipo !== "generale" && a.id === b.id));

// L'unico punto in cui conta se è una Fonte, un Tema o la generale: l'avvio.
async function avviaRicercaCandidata({ soggetto }: RicercaCandidata, ricerca: RicercaRegistrata, deps: DipendenzeEsecuzione) {
  switch (soggetto.genere) {
    case "fonte":
      return avviaRicercaPerFonte(soggetto.fonte, ricerca, deps);
    case "tema":
      return avviaRicercaPerTema(
        { tipo: "tema", id: soggetto.tema.id, nome: soggetto.tema.nome, descrizione: soggetto.tema.descrizione },
        ricerca,
        deps,
      );
    case "generale":
      return avviaRicercaPerTema({ tipo: "generale" }, ricerca, deps);
  }
}

// Avvia un'esecuzione: le Ricerche per Fonte, per Tema e la generale entro un
// solo tetto, una dopo l'altra. Nessun retry: una Ricerca fallita si recupera
// all'esecuzione successiva, perché la finestra temporale parte dall'ultima
// Ricerca riuscita.
export async function avviaEsecuzione(deps: DipendenzeEsecuzione): Promise<EsitoAvvioEsecuzione> {
  // Prima di registrare qualcosa: un errore di configurazione (URL del webhook
  // mancante) non è un problema delle Fonti e non va registrato come tale.
  void deps.urlWebhook;
  const avviataIl = deps.ora();
  await deps.archivio.chiudiRicercheScadute(new Date(avviataIl.getTime() - ORE_SCADENZA * UN_ORA_MS), ERRORE_SCADUTA);
  const [fonti, temi] = await Promise.all([deps.archivio.fontiDaControllare(), deps.archivio.temiDaControllare()]);
  // La generale non richiede né Fonti né Temi: c'è sempre qualcosa da cercare.
  const candidate = [...fonti.map(candidataFonte), candidataGenerale(), ...temi.map(candidataTema)];
  const scelta = scegliRicerche(candidate, deps.tetto);

  const aperta = await deps.archivio.apriEsecuzione({
    avviataIl,
    daAvviare: scelta.daAvviare.map((r) => r.riferimento),
    saltate: scelta.saltate.map((r) => r.riferimento),
    bloccanteDal: inizioBlocco(avviataIl),
  });
  if (aperta.esito === "bloccata") return { esito: "gia_in_corso", inCorsoDal: aperta.inCorsoDal };

  // Una dopo l'altra: l'errore di una Ricerca, anche imprevisto (per esempio il
  // database), non ferma le altre.
  let fallite = 0;
  for (const candidata of scelta.daAvviare) {
    const ricercaId = aperta.ricerche.find((r) => stessoRiferimento(r.riferimento, candidata.riferimento))?.ricercaId;
    if (ricercaId === undefined) continue;
    try {
      const avvio = await avviaRicercaCandidata(candidata, { id: ricercaId, avviataIl }, deps);
      if (avvio.esito === "fallita") fallite++;
    } catch (e) {
      console.error(`Ricerca ${ricercaId} per ${candidata.etichetta} non avviata`, e);
      fallite++;
      // Se anche questa scrittura non riesce, la Ricerca resta in corso finché non scade.
      await deps.archivio.segnaFallita(ricercaId, ERRORE_IMPREVISTO).catch((errore: unknown) => {
        console.error(`Ricerca ${ricercaId} non segnata come fallita`, errore);
      });
    }
  }
  return {
    esito: "avviata",
    avviataIl,
    avviate: scelta.daAvviare.length - fallite,
    fallite,
    saltate: scelta.saltate.length,
  };
}

// ---- Esito dell'ultima esecuzione ----
// L'unica traccia del log nella UI: accanto al pulsante «Avvia ricerca ora».

export type RicercaDellEsecuzione = {
  tipo: "per_fonte" | "per_tema";
  // Nome della Fonte o del Tema; null se nel frattempo è stato eliminato e,
  // per una Ricerca per Tema, per la Ricerca generale.
  fonte: string | null;
  esito: EsitoRicerca;
  notizieCreate: number;
  attiCreati: number;
};

export type UltimaEsecuzione = { avviataIl: Date; ricerche: RicercaDellEsecuzione[] };

export type EsitoEsecuzione = {
  stato: "in_corso" | "completata" | "fonti_non_leggibili";
  avviataIl: Date;
  descrizione: string;
};

function quante(n: number, singolare: string, plurale: string): string {
  return `${n} ${n === 1 ? singolare : plurale}`;
}

const nomi = (ricerche: readonly RicercaDellEsecuzione[]) =>
  ricerche.map((r) => r.fonte ?? (r.tipo === "per_tema" ? "Ricerca generale" : "Fonte eliminata")).join(", ");

// Le Ricerche di un'esecuzione hanno tutte lo stesso avvio: dopo 2 ore quelle
// ancora in corso sono senza risposta (come per il blocco di nuovi avvii).
export function esitoEsecuzione({ avviataIl, ricerche }: UltimaEsecuzione, ora: Date): EsitoEsecuzione {
  const partite = ricerche.filter((r) => r.esito !== "saltata_per_tetto");
  const inCorso = partite.filter((r) => r.esito === "in_corso");
  const saltate = ricerche.length - partite.length;
  const conTemi = ricerche.some((r) => r.tipo === "per_tema");
  const frasi: string[] = [];
  let stato: EsitoEsecuzione["stato"];

  if (inCorso.length > 0 && avviataIl > inizioBlocco(ora)) {
    stato = "in_corso";
    const concluse = partite.length - inCorso.length;
    frasi.push(`${quante(concluse, "Ricerca conclusa", "Ricerche concluse")} su ${partite.length}.`);
  } else {
    const completate = partite.filter((r) => r.esito === "completata");
    const fonti = quante(completate.filter((r) => r.tipo === "per_fonte").length, "Fonte controllata", "Fonti controllate");
    const temi = quante(completate.filter((r) => r.tipo === "per_tema").length, "Ricerca per Tema", "Ricerche per Tema");
    const fallite = partite.filter((r) => r.esito === "fallita");
    const notizie = completate.reduce((somma, r) => somma + r.notizieCreate, 0);
    const attiNuovi = completate.reduce((somma, r) => somma + r.attiCreati, 0);
    stato = fallite.length > 0 || inCorso.length > 0 ? "fonti_non_leggibili" : "completata";
    frasi.push(
      `${conTemi ? `${fonti} e ${temi}` : fonti}, ${quante(notizie, "Notizia nuova", "Notizie nuove")}, ${quante(attiNuovi, "Atto nuovo", "Atti nuovi")}.`,
    );
    if (fallite.length > 0) frasi.push(`Non leggibili: ${nomi(fallite)}.`);
    if (inCorso.length > 0) frasi.push(`Senza risposta: ${nomi(inCorso)}.`);
  }
  if (saltate > 0) frasi.push(`${conTemi ? quante(saltate, "Ricerca saltata", "Ricerche saltate") : quante(saltate, "Fonte saltata", "Fonti saltate")} per tetto.`);
  return { stato, avviataIl, descrizione: frasi.join(" ") };
}
