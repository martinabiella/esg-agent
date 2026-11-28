// Parti comuni delle pagine con tabella (Normative, Notizie, Clienti, Fonti): pagina,
// ordinamento e indirizzi. Tutto sta nell'indirizzo, quindi una vista si può condividere.

export const PER_PAGINA = 25;

type Params = Record<string, string | string[] | undefined>;

export function paginaDaParams(valore: string | string[] | undefined): number {
  if (typeof valore !== "string" || !/^\d{1,6}$/.test(valore)) return 1;
  return Math.max(1, Number(valore));
}

export type Paginazione = {
  pagina: number;
  pagine: number;
  // Posizione (1-based) del primo e dell'ultimo elemento mostrato; 0 se non ce ne sono.
  da: number;
  a: number;
  offset: number;
};

// Una pagina oltre l'ultima torna all'ultima: un indirizzo vecchio non mostra una tabella vuota.
export function paginazione(totale: number, paginaRichiesta: number, perPagina = PER_PAGINA): Paginazione {
  const pagine = Math.max(1, Math.ceil(totale / perPagina));
  const pagina = Math.min(Math.max(1, paginaRichiesta), pagine);
  const offset = (pagina - 1) * perPagina;
  return { pagina, pagine, da: totale === 0 ? 0 : offset + 1, a: Math.min(offset + perPagina, totale), offset };
}

// Numeri da mostrare nella barra delle pagine: sempre la prima e l'ultima, la corrente con i
// vicini, e «…» (null) dove si salta.
export function numeriPagina(pagina: number, pagine: number): (number | null)[] {
  const voci = new Set([1, pagine, pagina - 1, pagina, pagina + 1].filter((n) => n >= 1 && n <= pagine));
  const ordinati = [...voci].sort((a, b) => a - b);
  const risultato: (number | null)[] = [];
  for (const [i, n] of ordinati.entries()) {
    if (i > 0 && n - ordinati[i - 1] > 1) risultato.push(null);
    risultato.push(n);
  }
  return risultato;
}

export type Ordine<C extends string> = { colonna: C; discendente: boolean };

// «titolo» è crescente, «-titolo» decrescente. Una colonna non ammessa torna al predefinito.
export function ordineDaParams<C extends string>(
  valore: string | string[] | undefined,
  ammesse: readonly C[],
  predefinito: Ordine<C>,
): Ordine<C> {
  if (typeof valore !== "string") return predefinito;
  const discendente = valore.startsWith("-");
  const colonna = discendente ? valore.slice(1) : valore;
  return (ammesse as readonly string[]).includes(colonna) ? { colonna: colonna as C, discendente } : predefinito;
}

export function ordineComeParametro<C extends string>(ordine: Ordine<C>): string {
  return `${ordine.discendente ? "-" : ""}${ordine.colonna}`;
}

// Cliccando sulla colonna già ordinata si inverte la direzione; altrimenti si parte dal crescente.
export function ordineSuccessivo<C extends string>(attuale: Ordine<C>, colonna: C): Ordine<C> {
  return { colonna, discendente: attuale.colonna === colonna ? !attuale.discendente : false };
}

// L'indirizzo di una vista: i parametri vuoti o uguali al predefinito non compaiono, e
// cambiando un filtro si torna alla prima pagina.
export function indirizzoElenco(
  base: string,
  parametri: Record<string, string | number | null | undefined>,
  predefiniti: Record<string, string> = {},
): string {
  const q = new URLSearchParams();
  for (const [chiave, valore] of Object.entries(parametri)) {
    if (valore === null || valore === undefined || valore === "") continue;
    const testo = String(valore);
    if (predefiniti[chiave] === testo) continue;
    q.set(chiave, testo);
  }
  const testo = q.toString();
  return testo ? `${base}?${testo}` : base;
}

export function primoValore(params: Params, chiave: string): string | undefined {
  const v = params[chiave];
  return typeof v === "string" ? v : undefined;
}
