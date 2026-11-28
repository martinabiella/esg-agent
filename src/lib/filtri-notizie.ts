// Vista dell'elenco Notizie letta dall'indirizzo: quale tab, quale ricerca, quale pagina e
// quale ordine. I valori non validi tornano al predefinito, mai un errore.
import { ordineDaParams, paginaDaParams, type Ordine } from "./elenco";
import { pulisciRicerca } from "./ricerca";

export const VISTE_NOTIZIE = ["tutte", "controllare", "novita"] as const;
export type VistaNotizie = (typeof VISTE_NOTIZIE)[number];

export const etichettaVistaNotizie: Record<VistaNotizie, string> = {
  tutte: "Tutte",
  controllare: "Da controllare",
  novita: "Segnalano novità",
};

export const COLONNE_NOTIZIE = ["data", "titolo"] as const;
export type ColonnaNotizie = (typeof COLONNE_NOTIZIE)[number];
export const ORDINE_NOTIZIE_PREDEFINITO: Ordine<ColonnaNotizie> = { colonna: "data", discendente: true };

export type FiltriNotizie = { vista: VistaNotizie; q: string | null };
export type VistaElencoNotizie = { filtri: FiltriNotizie; pagina: number; ordine: Ordine<ColonnaNotizie> };

type Params = Record<string, string | string[] | undefined>;

export function vistaNotizieDaParams(params: Params): VistaElencoNotizie {
  const v = params.vista;
  return {
    filtri: {
      vista: typeof v === "string" && (VISTE_NOTIZIE as readonly string[]).includes(v) ? (v as VistaNotizie) : "tutte",
      q: pulisciRicerca(params.q),
    },
    pagina: paginaDaParams(params.pagina),
    ordine: ordineDaParams(params.ordine, COLONNE_NOTIZIE, ORDINE_NOTIZIE_PREDEFINITO),
  };
}
