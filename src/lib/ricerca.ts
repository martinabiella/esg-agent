// Ricerca testuale della home: Atti e Notizie per parola.

export const LUNGHEZZA_MINIMA_RICERCA = 2;
export const LUNGHEZZA_MASSIMA_RICERCA = 100;

// Il testo cercato, ripulito: spazi normalizzati, lunghezza limitata; null se è troppo corto
// per cercare qualcosa di sensato (una lettera troverebbe quasi tutto).
export function pulisciRicerca(valore: string | string[] | undefined): string | null {
  const testo = typeof valore === "string" ? valore.replace(/\s+/g, " ").trim().slice(0, LUNGHEZZA_MASSIMA_RICERCA) : "";
  return testo.length >= LUNGHEZZA_MINIMA_RICERCA ? testo : null;
}

// Per ILIKE: % _ e \ vanno cercati come caratteri normali, non come caratteri jolly.
export function modelloIlike(testo: string): string {
  return `%${testo.replace(/[\\%_]/g, "\\$&")}%`;
}
