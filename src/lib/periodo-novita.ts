// Periodi offerti dallo storico delle Novità; il filtro sta nell'URL (?giorni=30).
export const PERIODI_NOVITA = [
  { giorni: 7, etichetta: "Ultimi 7 giorni" },
  { giorni: 30, etichetta: "Ultimi 30 giorni" },
  { giorni: 90, etichetta: "Ultimi 90 giorni" },
] as const;

export const GIORNI_PREDEFINITI = 30;

// Un valore fuori elenco (o ripetuto) non è un errore: si usa il predefinito.
export function giorniNovita(valore: string | string[] | undefined): number {
  if (typeof valore !== "string") return GIORNI_PREDEFINITI;
  const trovato = PERIODI_NOVITA.find((p) => String(p.giorni) === valore);
  return trovato ? trovato.giorni : GIORNI_PREDEFINITI;
}
