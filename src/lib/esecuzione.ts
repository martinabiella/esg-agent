// Esecuzione: le Ricerche avviate insieme, dal cron del lunedì o dal pulsante
// «Avvia ricerca ora» della pagina Fonti (ADR 0002). Non ha una tabella: sono
// le Ricerche registrate con lo stesso avviata_il.
// Vocabolario: vedi GLOSSARY.md

import { TIPI_FONTE } from "./fonte";
import { ETICHETTA_GIURISDIZIONE, type IterDaControllare, avviaRicercaPerIter } from "./ricerca-iter";
import type { GiurisdizioneAtto } from "./tipi-atto";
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
// lascia spazio alle Fonti e ai Temi, con margine per la crescita dell'elenco.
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

// Una Ricerca candidata all'esecuzione: per Fonte, per Tema o di iter. Riferimento,
// etichetta e priorità si ricavano una volta sola, qui; la distinzione resta
// nel soggetto, che serve solo all'avvio.
// ultimaPartitaIl: avvio dell'ultima Ricerca partita davvero (non saltata per
// tetto); null se non è mai partita.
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
    | { genere: "iter"; iter: IterDaControllare };
};

// Gruppi di priorità: l'iter degli Atti seguiti (ADR 0005), Fonti ufficiali,
// Fonti editoriali, Temi. Le Fonti partono da 1 per lasciare il posto all'iter.
const PRIORITA_ITER = 0;
const PRIORITA_TEMA = TIPI_FONTE.length + 1;

export const candidataFonte = (fonte: FonteDaControllare): RicercaCandidata => ({
  riferimento: { tipo: "fonte", id: fonte.id },
  etichetta: `la Fonte ${fonte.id}`,
  priorita: TIPI_FONTE.indexOf(fonte.tipo) + 1,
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

export const candidataIter = (iter: IterDaControllare): RicercaCandidata => ({
  riferimento: { tipo: "iter", giurisdizione: iter.giurisdizione, id: iter.numero },
  etichetta: `l'iter ${ETICHETTA_GIURISDIZIONE[iter.giurisdizione]} (gruppo ${iter.numero})`,
  priorita: PRIORITA_ITER,
  ultimaPartitaIl: iter.ultimaPartitaIl,
  soggetto: { genere: "iter", iter },
});

export type SceltaRicerche = { daAvviare: RicercaCandidata[]; saltate: RicercaCandidata[] };

const ultimaPartita = (r: RicercaCandidata): number => r.ultimaPartitaIl?.getTime() ?? -Infinity;

// A parità di gruppo, prima le Ricerche mai partite e poi quelle partite meno di
// recente: chi è saltato per tetto una settimana passa davanti la successiva.
export function scegliRicerche(ricerche: readonly RicercaCandidata[], tetto: number): SceltaRicerche {
  const ordinate = [...ricerche].sort(
    (a, b) => a.priorita - b.priorita || ultimaPartita(a) - ultimaPartita(b) || a.riferimento.id - b.riferimento.id,
  );
  return { daAvviare: ordinate.slice(0, tetto), saltate: ordinate.slice(tetto) };
}

// ---- Avvio ----

// Come una Ricerca si registra: la Fonte o il Tema per id; l'iter per
// Giurisdizione e numero del gruppo (id).
export type RiferimentoRicerca =
  | { tipo: "fonte" | "tema"; id: number }
  | { tipo: "iter"; giurisdizione: GiurisdizioneAtto; id: number };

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
  // I gruppi di Atti seguiti, per Giurisdizione; vuoto se non ce ne sono.
  iterDaControllare(): Promise<IterDaControllare[]>;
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
  | { esito: "gia_in_corso"; inCorsoDal: Date }
  // Niente da cercare: nessuna Fonte, nessun Tema monitorato, nessun Atto seguito.
  | { esito: "nessuna_fonte" };

const stessoRiferimento = (a: RiferimentoRicerca, b: RiferimentoRicerca) =>
  a.tipo === b.tipo && a.id === b.id && (a.tipo !== "iter" || (b.tipo === "iter" && a.giurisdizione === b.giurisdizione));

// L'unico punto in cui conta il genere della Ricerca: l'avvio.
async function avviaRicercaCandidata({ soggetto }: RicercaCandidata, ricerca: RicercaRegistrata, deps: DipendenzeEsecuzione) {
  switch (soggetto.genere) {
    case "fonte":
      return avviaRicercaPerFonte(soggetto.fonte, ricerca, deps);
    case "tema":
      return avviaRicercaPerTema(soggetto.tema, ricerca, deps);
    case "iter":
      return avviaRicercaPerIter(soggetto.iter, ricerca, deps);
  }
}

// Avvia un'esecuzione: le Ricerche di iter, per Fonte e per Tema entro un solo tetto,
// una dopo l'altra. La Ricerca generale non c'è più (#75): con l'ambito chiuso
// rifaceva, meno a fondo, il lavoro delle Ricerche per Tema. Nessun retry: una Ricerca fallita si recupera
// all'esecuzione successiva, perché la finestra temporale parte dall'ultima
// Ricerca riuscita.
export async function avviaEsecuzione(deps: DipendenzeEsecuzione): Promise<EsitoAvvioEsecuzione> {
  // Prima di registrare qualcosa: un errore di configurazione (URL del webhook
  // mancante) non è un problema delle Fonti e non va registrato come tale.
  void deps.urlWebhook;
  const avviataIl = deps.ora();
  await deps.archivio.chiudiRicercheScadute(new Date(avviataIl.getTime() - ORE_SCADENZA * UN_ORA_MS), ERRORE_SCADUTA);
  const [fonti, temi, iter] = await Promise.all([
    deps.archivio.fontiDaControllare(),
    deps.archivio.temiDaControllare(),
    deps.archivio.iterDaControllare(),
  ]);
  if (fonti.length === 0 && temi.length === 0 && iter.length === 0) return { esito: "nessuna_fonte" };
  const candidate = [...iter.map(candidataIter), ...fonti.map(candidataFonte), ...temi.map(candidataTema)];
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
  tipo: "per_fonte" | "per_tema" | "per_iter";
  // Nome della Fonte o del Tema; null se nel frattempo è stato eliminato (o,
  // nelle Esecuzioni prima della #75, per la Ricerca generale). Per l'iter, la
  // Giurisdizione («Iter Italia»).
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

// «A», «A e B», «A, B e C».
const elenco = (voci: string[]) => (voci.length < 2 ? voci.join("") : `${voci.slice(0, -1).join(", ")} e ${voci[voci.length - 1]}`);

const nomi = (ricerche: readonly RicercaDellEsecuzione[]) =>
  ricerche.map((r) => r.fonte ?? (r.tipo === "per_tema" ? "Tema eliminato" : "Fonte eliminata")).join(", ");

// Le Ricerche di un'esecuzione hanno tutte lo stesso avvio: dopo 2 ore quelle
// ancora in corso sono senza risposta (come per il blocco di nuovi avvii).
export function esitoEsecuzione({ avviataIl, ricerche }: UltimaEsecuzione, ora: Date): EsitoEsecuzione {
  const partite = ricerche.filter((r) => r.esito !== "saltata_per_tetto");
  const inCorso = partite.filter((r) => r.esito === "in_corso");
  const saltate = ricerche.length - partite.length;
  const conTemi = ricerche.some((r) => r.tipo === "per_tema");
  const conIter = ricerche.some((r) => r.tipo === "per_iter");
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
    const iter = quante(completate.filter((r) => r.tipo === "per_iter").length, "Ricerca di iter", "Ricerche di iter");
    const attiNuovi = completate.reduce((somma, r) => somma + r.attiCreati, 0);
    stato = fallite.length > 0 || inCorso.length > 0 ? "fonti_non_leggibili" : "completata";
    frasi.push(
      `${elenco([fonti, ...(conTemi ? [temi] : []), ...(conIter ? [iter] : [])])}, ${quante(notizie, "Notizia nuova", "Notizie nuove")}, ${quante(attiNuovi, "Atto nuovo", "Atti nuovi")}.`,
    );
    if (fallite.length > 0) frasi.push(`Non leggibili: ${nomi(fallite)}.`);
    if (inCorso.length > 0) frasi.push(`Senza risposta: ${nomi(inCorso)}.`);
  }
  if (saltate > 0) frasi.push(`${conTemi || conIter ? quante(saltate, "Ricerca saltata", "Ricerche saltate") : quante(saltate, "Fonte saltata", "Fonti saltate")} per tetto.`);
  return { stato, avviataIl, descrizione: frasi.join(" ") };
}
