// Solo per i test: client Parallel e archivio delle Ricerche in memoria, con le
// stesse regole del database (src/db/ricerche.ts).

import type { AttoDaCreare } from "./atti-nuovi";
import { type AttoCatalogo, chiaveAtto } from "./atto-citato";
import type { CambioApplicato, StatoAtto, StatoConfermato } from "./cambi-di-stato";
import type { ArchivioEsecuzioni, DipendenzeEsecuzione, FonteDaControllare, NuovaEsecuzione, RiferimentoRicerca } from "./esecuzione";
import { type AttoSeguito, type IterDaControllare, gruppiIter } from "./ricerca-iter";
import type { GiurisdizioneAtto } from "./tipi-atto";
import type { ClientParallel, RichiestaTaskRun, RisultatoTaskRun } from "./parallel";
import { type CollegamentoAtto, type EsitoRicerca, type NotiziaDaSalvare, type SettoreConDescrizione, type TemaAmbito, dominio } from "./ricerca-fonte";

export const ORA = new Date("2026-11-19T06:00:00Z");

export type RicercaFinta = {
  id: number;
  fonteId: number | null;
  // Id del Tema; null per una Ricerca per Fonte.
  temaId: number | null;
  tipo: "per_fonte" | "per_tema" | "per_iter";
  // Solo per le Ricerche di iter.
  giurisdizione?: GiurisdizioneAtto;
  gruppo?: number;
  avviataIl: Date;
  parallelRunId: string | null;
  esito: EsitoRicerca;
  errore: string | null;
  notizieCreate: number;
  attiCreati: number;
};

// Salvata: i collegamenti agli Atti nuovi sono già risolti in `collegamenti`;
// `atti` sono i soli id, per confronti brevi.
export type NotiziaFinta = Omit<NotiziaDaSalvare, "atti" | "attiNuovi"> & {
  id: number;
  atti: number[];
  collegamenti: CollegamentoAtto[];
};

export class ArchivioFinto implements ArchivioEsecuzioni {
  // I Temi monitorati con il loro id, per la scoperta.
  temiConId: { id: number; nome: string; descrizione: string }[] = [];
  ultimaRiuscitaTema = new Map<number, Date>();
  fonti: FonteDaControllare[] = [];
  ricerche: RicercaFinta[] = [];
  notizie: NotiziaFinta[] = [];
  ultimaRiuscita = new Map<number, Date>();
  atti: AttoCatalogo[] = [];
  stati: StatoAtto[] = [];
  // Le voci aggiunte allo storico dall'agente e la data di conferma dello Stato.
  storico: { attoId: number; stato: CambioApplicato["stato"]; data: string }[] = [];
  statoConfermatoIl = new Map<number, Date>();
  settori: SettoreConDescrizione[] = [];
  // Gli Atti nati da una Ricerca, con la Fonte di origine.
  attiCreati: (AttoDaCreare & { id: number; fonteId: number | null })[] = [];

  async fontiDaControllare() {
    return this.fonti;
  }
  // Gli Atti seguiti, già selezionati: il DB li sceglie con una query.
  attiSeguiti: AttoSeguito[] = [];
  async iterDaControllare(): Promise<IterDaControllare[]> {
    return gruppiIter(this.attiSeguiti).map((g) => {
      const partite = this.ricerche.filter(
        (r) => r.tipo === "per_iter" && r.giurisdizione === g.giurisdizione && r.gruppo === g.numero && r.esito !== "saltata_per_tetto",
      );
      return { ...g, ultimaPartitaIl: partite.length === 0 ? null : new Date(Math.max(...partite.map((r) => r.avviataIl.getTime()))) };
    });
  }
  async temiDaControllare() {
    return this.temiConId.map((t) => ({ ...t, ultimaPartitaIl: this.ultimaPartitaDi(t.id) }));
  }
  // Avvio dell'ultima Ricerca per Tema partita davvero (non saltata per tetto).
  private ultimaPartitaDi(temaId: number) {
    const partite = this.ricerche.filter((r) => r.tipo === "per_tema" && r.temaId === temaId && r.esito !== "saltata_per_tetto");
    return partite.length === 0 ? null : new Date(Math.max(...partite.map((r) => r.avviataIl.getTime())));
  }
  // Come il DB: l'esecuzione non si apre se c'è una Ricerca in corso avviata
  // dopo bloccanteDal.
  async apriEsecuzione({ avviataIl, daAvviare, saltate, bloccanteDal }: NuovaEsecuzione) {
    const bloccanti = this.ricerche.filter((r) => r.esito === "in_corso" && r.avviataIl > bloccanteDal);
    if (bloccanti.length > 0) {
      const inCorsoDal = new Date(Math.max(...bloccanti.map((r) => r.avviataIl.getTime())));
      return { esito: "bloccata" as const, inCorsoDal };
    }
    const registra = (riferimento: RiferimentoRicerca, esito: EsitoRicerca) => {
      const id = this.ricerche.length + 1;
      this.ricerche.push({
        id,
        tipo: `per_${riferimento.tipo}`,
        fonteId: riferimento.tipo === "fonte" ? riferimento.id : null,
        temaId: riferimento.tipo === "tema" ? riferimento.id : null,
        ...(riferimento.tipo === "iter" ? { giurisdizione: riferimento.giurisdizione, gruppo: riferimento.id } : {}),
        avviataIl,
        parallelRunId: null,
        esito,
        errore: null,
        notizieCreate: 0,
        attiCreati: 0,
      });
      return { riferimento, ricercaId: id };
    };
    const ricerche = daAvviare.map((r) => registra(r, "in_corso"));
    for (const r of saltate) registra(r, "saltata_per_tetto");
    return { esito: "aperta" as const, ricerche };
  }
  async chiudiRicercheScadute(avviatePrima: Date, errore: string) {
    const scadute = this.ricerche.filter(
      (r) => r.esito === "in_corso" && r.parallelRunId === null && r.avviataIl < avviatePrima,
    );
    for (const r of scadute) Object.assign(r, { esito: "fallita", errore });
    return scadute.length;
  }

  async ultimaRicercaRiuscita(fonteId: number) {
    return this.ultimaRiuscita.get(fonteId) ?? null;
  }
  async ultimaRicercaRiuscitaPerTema(temaId: number) {
    return this.ultimaRiuscitaTema.get(temaId) ?? null;
  }
  async assegnaRun(ricercaId: number, runId: string) {
    const r = this.ricerche.find((x) => x.id === ricercaId);
    if (r) r.parallelRunId = runId;
  }
  async ricercaPerRunId(runId: string) {
    const r = this.ricerche.find((x) => x.parallelRunId === runId);
    return r ? { id: r.id, esito: r.esito } : null;
  }
  async attiCatalogo() {
    return this.atti;
  }
  async statiAtti() {
    return this.stati;
  }
  async settoriCatalogo() {
    return this.settori;
  }
  // I Temi monitorati con la descrizione.
  ambitoMonitorato: TemaAmbito[] = [];
  async ambito() {
    return this.ambitoMonitorato;
  }
  async dominiFonti() {
    return this.fonti.map((f) => dominio(f.url));
  }
  // Come il DB: solo se la Ricerca è ancora in corso. Un URL già presente non
  // crea una seconda Notizia (vincolo unique su notizia.url); un identificativo
  // già presente non crea un secondo Atto (unique su identificativo_ufficiale);
  // né Temi né Settori si creano mai.
  // I cambi di Stato valgono solo per Atti non Non rilevanti né abrogati, con data
  // successiva all'ultima dello storico; le voci identiche non si duplicano.
  async completaRicerca(id: number, notizie: NotiziaDaSalvare[], atti: AttoDaCreare[], cambi: CambioApplicato[] = [], conferme: StatoConfermato[] = []) {
    const r = this.ricerche.find((x) => x.id === id);
    if (!r || r.esito !== "in_corso") return null;

    const nuoviAtti = atti.filter(
      (a) => !this.atti.some((e) => e.identificativoUfficiale && chiaveAtto(e.identificativoUfficiale, e.giurisdizione) === chiaveAtto(a.identificativoUfficiale, a.giurisdizione)),
    );
    for (const a of nuoviAtti) {
      const nuovo = { ...a, id: this.atti.length + 1, fonteId: r.fonteId };
      this.attiCreati.push(nuovo);
      this.atti.push({
        id: nuovo.id,
        titolo: a.titolo,
        identificativoUfficiale: a.identificativoUfficiale,
        giurisdizione: a.giurisdizione,
        nonRilevante: false,
      });
    }

    const nuove = notizie.filter((n) => !this.notizie.some((e) => e.url === n.url));
    for (const { attiNuovi, atti: citati, ...n } of nuove) {
      const daNuovi = attiNuovi.flatMap(({ chiave, oggetto }) => {
        const atto = this.atti.find(
          (a) => !a.nonRilevante && a.identificativoUfficiale !== null && chiaveAtto(a.identificativoUfficiale, a.giurisdizione) === chiave,
        );
        return atto ? [{ attoId: atto.id, oggetto }] : [];
      });
      // Come il DB: solo Atti esistenti e non Non rilevanti. Gli Atti del catalogo
      // e quelli appena creati non si sovrappongono: un collegamento per Atto.
      const collegamenti = [...citati.filter((c) => this.atti.some((a) => a.id === c.attoId && !a.nonRilevante)), ...daNuovi].filter(
        (c, i, tutti) => tutti.findIndex((x) => x.attoId === c.attoId) === i,
      );
      this.notizie.push({ ...n, atti: collegamenti.map((c) => c.attoId), collegamenti, id: this.notizie.length + 1 });
    }
    let cambiDiStato = 0;
    for (const c of [...cambi].sort((a, b) => a.data.localeCompare(b.data))) {
      const stato = this.stati.find((s) => s.attoId === c.attoId);
      const atto = this.atti.find((a) => a.id === c.attoId);
      if (!stato || !atto || atto.nonRilevante || stato.stato === "abrogato") continue;
      if (stato.ultimaDataStato !== null && c.data <= stato.ultimaDataStato) continue;
      if (this.storico.some((v) => v.attoId === c.attoId && v.stato === c.stato && v.data === c.data)) continue;
      this.storico.push({ attoId: c.attoId, stato: c.stato, data: c.data });
      Object.assign(stato, { stato: c.stato, ultimaDataStato: c.data });
      this.statoConfermatoIl.set(c.attoId, ORA);
      cambiDiStato++;
    }
    for (const { attoId, stato: attestato } of conferme) {
      const stato = this.stati.find((s) => s.attoId === attoId);
      const atto = this.atti.find((a) => a.id === attoId);
      // Come il DB: conferma solo se lo Stato attuale è quello attestato.
      if (stato && atto && !atto.nonRilevante && stato.stato !== "abrogato" && stato.stato === attestato) this.statoConfermatoIl.set(attoId, ORA);
    }
    Object.assign(r, { esito: "completata", notizieCreate: nuove.length, attiCreati: nuoviAtti.length });
    return { notizieCreate: nuove.length, attiCreati: nuoviAtti.length, cambiDiStato };
  }
  async segnaFallita(id: number, errore: string) {
    const r = this.ricerche.find((x) => x.id === id);
    if (!r || r.esito !== "in_corso") return false;
    Object.assign(r, { esito: "fallita", errore });
    return true;
  }
}

export class ClientFinto implements ClientParallel {
  richieste: RichiestaTaskRun[] = [];
  risultati = new Map<string, RisultatoTaskRun>();
  falliscePer = new Map<string, Error>();

  async avviaTaskRun(richiesta: RichiestaTaskRun) {
    const errore = this.falliscePer.get(String(richiesta.metadata.fonte_nome ?? richiesta.metadata.tema_nome ?? `iter_${richiesta.metadata.iter_giurisdizione}`));
    if (errore) throw errore;
    this.richieste.push(richiesta);
    return { runId: `trun_${this.richieste.length}` };
  }
  async risultatoTaskRun(runId: string) {
    const risultato = this.risultati.get(runId);
    if (!risultato) throw new Error(`run ${runId} sconosciuto`);
    return risultato;
  }
}

export function dipendenze(tetto = 20) {
  const archivio = new ArchivioFinto();
  const client = new ClientFinto();
  const deps: DipendenzeEsecuzione = {
    archivio,
    client,
    urlWebhook: "https://esg.esempio.it/api/parallel/webhook",
    ora: () => ORA,
    tetto,
  };
  return { archivio, client, deps };
}
