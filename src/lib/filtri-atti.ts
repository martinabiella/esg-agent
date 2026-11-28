// Filtri dell'elenco Atti letti dalla query string. I valori non validi sono
// ignorati (filtro vuoto), mai un errore.
import { stato } from "../db/schema";
import { idIntero } from "./id";
import { ordineDaParams, paginaDaParams, type Ordine } from "./elenco";
import { pulisciRicerca } from "./ricerca";

export type StatoAtto = (typeof stato.enumValues)[number];

export type FiltriAtti = {
  settoreId?: number;
  temaId?: number;
  stato?: StatoAtto;
  // Testo cercato nel titolo e nell'identificativo ufficiale.
  q?: string;
};

type Params = Record<string, string | string[] | undefined>;

export function filtriAttiDaParams(params: Params): FiltriAtti {
  const filtri: FiltriAtti = {};
  const settoreId = idIntero(params.settore);
  if (settoreId !== null) filtri.settoreId = settoreId;
  const temaId = idIntero(params.tema);
  if (temaId !== null) filtri.temaId = temaId;
  const s = params.stato;
  if (typeof s === "string" && (stato.enumValues as readonly string[]).includes(s)) {
    filtri.stato = s as StatoAtto;
  }
  const q = pulisciRicerca(params.q);
  if (q !== null) filtri.q = q;
  return filtri;
}

export const COLONNE_ATTI = ["titolo", "stato", "aggiornamento"] as const;
export type ColonnaAtti = (typeof COLONNE_ATTI)[number];
// Dal più recentemente aggiornato: è ciò che una persona cerca per prima.
export const ORDINE_ATTI_PREDEFINITO: Ordine<ColonnaAtti> = { colonna: "aggiornamento", discendente: true };

export type VistaAtti = { filtri: FiltriAtti; pagina: number; ordine: Ordine<ColonnaAtti> };

// Filtri, pagina e ordinamento dell'elenco, tutti dall'indirizzo.
export function vistaAttiDaParams(params: Params): VistaAtti {
  return {
    filtri: filtriAttiDaParams(params),
    pagina: paginaDaParams(params.pagina),
    ordine: ordineDaParams(params.ordine, COLONNE_ATTI, ORDINE_ATTI_PREDEFINITO),
  };
}
