// Vocabolario: vedi GLOSSARY.md (Avviso di conferma, Novità, Controllato)
//
// Logica pura della Panoramica (home): unisce le Novità del periodo scelto e
// l'Avviso di conferma in un'unica griglia di card, una per Atto.
// Le righe arrivano da src/db/panoramica.ts.

import type { ImpattoClienti } from "./avviso-di-conferma";

export type Periodo = "visita" | "settimana" | "mese";

export function periodoDaParams(valore: string | string[] | undefined): Periodo {
  return valore === "mese" ? "mese" : valore === "settimana" ? "settimana" : "visita";
}

const data = (anno: number, mese: number, giorno: number) =>
  new Date(Date.UTC(anno, mese, giorno)).toISOString().slice(0, 10);

// Data di oggi nel fuso dell'app (AAAA-MM-GG): server e browser concordano.
export function oggiInItalia(adesso: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(adesso);
}

export type Intervallo = { da: string; a: string };

// Settimana di calendario (lunedì-domenica) o mese di calendario che contiene oggi.
// Gli estremi sono inclusi, come date AAAA-MM-GG.
export function intervalloPeriodo(periodo: Periodo, adesso: Date, ultimaVisita?: Date | null): Intervallo {
  if (periodo === "visita") {
    const da = ultimaVisita ?? new Date(adesso.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { da: da.toISOString().slice(0, 10), a: oggiInItalia(adesso) };
  }
  const [anno, mese, giorno] = oggiInItalia(adesso).split("-").map(Number);
  if (periodo === "mese") {
    return { da: data(anno, mese - 1, 1), a: data(anno, mese, 0) };
  }
  const giornoSettimana = new Date(Date.UTC(anno, mese - 1, giorno)).getUTCDay(); // 0 = domenica
  const daLunedi = (giornoSettimana + 6) % 7;
  return { da: data(anno, mese - 1, giorno - daLunedi), a: data(anno, mese - 1, giorno - daLunedi + 6) };
}

const mesi = [
  "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
  "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre",
];

export function etichettaPeriodo(periodo: Periodo, { da, a }: Intervallo): string {
  const [annoA, meseA, giornoA] = a.split("-").map(Number);
  const [, meseDa, giornoDa] = da.split("-").map(Number);
  if (periodo === "visita") return `Dall'ultima visita al ${giornoA} ${mesi[meseA - 1]} ${annoA}`;
  if (periodo === "mese") return `${mesi[meseA - 1][0].toUpperCase()}${mesi[meseA - 1].slice(1)} ${annoA}`;
  const inizio = meseDa === meseA ? `${giornoDa}` : `${giornoDa} ${mesi[meseDa - 1]}`;
  return `Settimana dal ${inizio} al ${giornoA} ${mesi[meseA - 1]} ${annoA}`;
}

// ---- Fasi dello Stato ----

export const FASI_STATO = ["proposta", "in_discussione", "approvato", "in_vigore"] as const;

// Fase raggiunta (1-4) per la barra di avanzamento; null per un Atto abrogato,
// che non ha una fase. «Modificato» è un Atto già in vigore.
export function faseStato(stato: string): number | null {
  if (stato === "abrogato") return null;
  if (stato === "modificato") return FASI_STATO.length;
  const indice = FASI_STATO.indexOf(stato as (typeof FASI_STATO)[number]);
  return indice === -1 ? null : indice + 1;
}

// ---- Card ----

export type RigheNovita = {
  // Atti creati nel periodo.
  nuoviAtti: { attoId: number; titolo: string; creatoIl: string; daAgente: boolean }[];
  // Cambi di Stato rilevati dall'agente nel periodo, visti o no.
  cambiDiStato: { id: number; attoId: number; titolo: string; stato: string; data: string; visto: boolean }[];
  // Notizie collegate ad Atti, trovate nel periodo.
  notizie: {
    notiziaId: number;
    notiziaTitolo: string;
    fonte: string;
    creataIl: string;
    attoId: number;
    attoTitolo: string;
    daControllare: boolean;
    // Già segnata come controllata da una persona: non è più una novità da mostrare.
    controllata: boolean;
  }[];
};

export type DaControllare = {
  atti: {
    attoId: number;
    titolo: string;
    contenutiGenerati: boolean;
    senzaSettori: boolean;
    cambiDiStato: { id: number; stato: string; data: string }[];
    notizie: { id: number; titolo: string }[];
    ultimoMovimento: string;
  }[];
};

export type CardNovita = {
  attoId: number;
  titolo: string;
  nuovo: boolean;
  daConfermare: boolean;
  senzaSettori: boolean;
  cambiDiStato: { id: number; stato: string; data: string; daVedere: boolean }[];
  notizie: { id: number; titolo: string; fonte: string | null; daControllare: boolean }[];
  // Data (AAAA-MM-GG) dell'ultimo fatto: ordina a parità di impatto.
  ultimoMovimento: string;
  // C'è almeno un motivo per cui una persona deve controllare l'Atto.
  daControllare: boolean;
  // Cosa ha visto chi apre la pagina: «Segna come controllato» chiude solo questo.
  mostrate: { cambiDiStato: number[]; notizie: number[] };
};

export function costruisciCard(novita: RigheNovita, aControllare: DaControllare): CardNovita[] {
  const perAtto = new Map<number, CardNovita>();
  const card = (attoId: number, titolo: string): CardNovita => {
    let c = perAtto.get(attoId);
    if (!c) {
      c = {
        attoId,
        titolo,
        nuovo: false,
        daConfermare: false,
        senzaSettori: false,
        cambiDiStato: [],
        notizie: [],
        ultimoMovimento: "",
        daControllare: false,
        mostrate: { cambiDiStato: [], notizie: [] },
      };
      perAtto.set(attoId, c);
    }
    return c;
  };
  const movimento = (c: CardNovita, d: string) => {
    if (d > c.ultimoMovimento) c.ultimoMovimento = d;
  };
  const aggiungiCambio = (c: CardNovita, cambio: { id: number; stato: string; data: string }, daVedere: boolean) => {
    const esistente = c.cambiDiStato.find((x) => x.id === cambio.id);
    if (esistente) esistente.daVedere ||= daVedere;
    else c.cambiDiStato.push({ ...cambio, daVedere });
    movimento(c, cambio.data);
  };
  const aggiungiNotizia = (
    c: CardNovita,
    n: { id: number; titolo: string; fonte: string | null },
    daControllare: boolean,
  ) => {
    const esistente = c.notizie.find((x) => x.id === n.id);
    if (esistente) {
      esistente.daControllare ||= daControllare;
      esistente.fonte ??= n.fonte;
    } else c.notizie.push({ ...n, daControllare });
  };

  for (const a of novita.nuoviAtti) {
    const c = card(a.attoId, a.titolo);
    c.nuovo ||= a.daAgente;
    movimento(c, a.creatoIl.slice(0, 10));
  }
  for (const x of novita.cambiDiStato) {
    aggiungiCambio(card(x.attoId, x.titolo), x, !x.visto);
  }
  for (const n of novita.notizie) {
    if (n.controllata) continue;
    const c = card(n.attoId, n.attoTitolo);
    aggiungiNotizia(c, { id: n.notiziaId, titolo: n.notiziaTitolo, fonte: n.fonte }, n.daControllare);
    movimento(c, n.creataIl.slice(0, 10));
  }

  // L'Avviso porta dentro anche ciò che è fuori dal periodo ma non è ancora stato controllato.
  for (const a of aControllare.atti) {
    const c = card(a.attoId, a.titolo);
    if (a.contenutiGenerati) c.daConfermare = true;
    c.senzaSettori ||= a.senzaSettori;
    for (const x of a.cambiDiStato) aggiungiCambio(c, x, true);
    for (const n of a.notizie) aggiungiNotizia(c, { ...n, fonte: null }, true);
    movimento(c, a.ultimoMovimento);
  }

  for (const c of perAtto.values()) {
    c.daControllare = c.daConfermare || c.senzaSettori || c.cambiDiStato.some((x) => x.daVedere) || c.notizie.some((n) => n.daControllare);
    c.mostrate = {
      cambiDiStato: c.cambiDiStato.filter((x) => x.daVedere).map((x) => x.id),
      notizie: c.notizie.filter((n) => n.daControllare).map((n) => n.id),
    };
  }
  return [...perAtto.values()];
}

// Più Clienti toccati prima (applicabili, poi da verificare); a parità i movimenti più recenti.
export function ordinaCard(
  card: readonly CardNovita[],
  impatto: ReadonlyMap<number, ImpattoClienti>,
): CardNovita[] {
  const di = (c: CardNovita) => impatto.get(c.attoId) ?? { applicabili: 0, daVerificare: 0 };
  return [...card].sort(
    (a, b) =>
      di(b).applicabili - di(a).applicabili ||
      di(b).daVerificare - di(a).daVerificare ||
      b.ultimoMovimento.localeCompare(a.ultimoMovimento) ||
      a.attoId - b.attoId,
  );
}

export type TemaConConteggio = { id: number | null; nome: string; conteggio: number };

// «Tutti i Temi» più un'etichetta per ogni Tema con almeno un Atto in griglia (conteggi
// per Atto: un Atto con più Temi conta in ciascuno). I Temi senza Atti restano visibili con 0
// finché esistono, così il filtro non cambia forma da una settimana all'altra.
export function conteggiPerTema(
  temi: readonly { id: number; nome: string }[],
  temiPerAtto: ReadonlyMap<number, readonly number[]>,
  attiInGriglia: readonly number[],
): TemaConConteggio[] {
  const perTema = new Map<number, number>();
  for (const attoId of attiInGriglia) {
    for (const temaId of temiPerAtto.get(attoId) ?? []) perTema.set(temaId, (perTema.get(temaId) ?? 0) + 1);
  }
  return [
    { id: null, nome: "Tutti i Temi", conteggio: attiInGriglia.length },
    ...temi
      .map((t) => ({ id: t.id, nome: t.nome, conteggio: perTema.get(t.id) ?? 0 }))
      .sort((a, b) => b.conteggio - a.conteggio || a.nome.localeCompare(b.nome, "it")),
  ];
}

// Titolo della pagina in due parti, perché «4 novità» va tra parentesi: gli Atti con novità
// e i Clienti che toccano (senza doppi conteggi).
export function partiTitolo(nAtti: number, nClienti: number): { novita: string; resto: string } {
  if (nAtti === 0) return { novita: "Nessuna novità", resto: "" };
  const novita = `${nAtti} novità`;
  if (nClienti === 0) return { novita, resto: "" };
  return {
    novita,
    resto: `${nAtti === 1 ? "tocca" : "toccano"} ${nClienti} ${nClienti === 1 ? "Cliente" : "Clienti"}`,
  };
}

export function titoloPanoramica(nAtti: number, nClienti: number): string {
  const { novita, resto } = partiTitolo(nAtti, nClienti);
  return resto ? `${novita} ${resto}` : novita;
}

export function sottotitoloPanoramica(daControllare: number): string {
  if (daControllare === 0) return "Non c'è nulla da controllare.";
  return daControllare === 1 ? "Ne resta 1 da controllare." : `Ne restano ${daControllare} da controllare.`;
}

// Le sigle dei Clienti per gli avatar: le iniziali di due parole, o le prime due lettere.
export function sigla(ragioneSociale: string): string {
  const parole = ragioneSociale.split(/\s+/).filter((p) => /\p{L}/u.test(p));
  if (parole.length >= 2) return `${parole[0][0]}${parole[1][0]}`.toUpperCase();
  return ragioneSociale.replace(/[^\p{L}]/gu, "").slice(0, 2).toUpperCase();
}

// ---- Date ----

// AAAA-MM-GG (o un ISO completo) -> «20/11».
export function giornoMese(iso: string): string {
  const [, mese, giorno] = iso.slice(0, 10).split("-");
  return `${giorno}/${mese}`;
}

// AAAA-MM-GG (o un ISO completo) -> «20/11/2026».
export function dataCompleta(iso: string): string {
  const [anno, mese, giorno] = iso.slice(0, 10).split("-");
  return `${giorno}/${mese}/${anno}`;
}

// Il cron parte ogni lunedì alle 05:00 UTC (vercel.json): il prossimo lunedì, o oggi se
// è lunedì e non è ancora partito. Restituisce la data AAAA-MM-GG in Italia.
export function prossimaEsecuzione(adesso: Date): string {
  const lunedi = 1;
  for (let i = 0; i < 8; i++) {
    const giorno = new Date(Date.UTC(adesso.getUTCFullYear(), adesso.getUTCMonth(), adesso.getUTCDate() + i, 5));
    if (giorno.getUTCDay() === lunedi && giorno > adesso) return giorno.toISOString().slice(0, 10);
  }
  throw new Error("unreachable");
}

export function dataEsteso(iso: string): string {
  const [, mese, giorno] = iso.split("-").map(Number);
  const giornoSettimana = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"][
    new Date(`${iso}T12:00:00Z`).getUTCDay()
  ];
  return `${giornoSettimana} ${giorno} ${mesi[mese - 1]}`;
}
