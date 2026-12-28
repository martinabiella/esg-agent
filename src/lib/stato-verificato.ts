// Lo Stato di un Atto è verificato quando una Fonte ufficiale lo ha confermato
// (data di conferma presente). Un Atto scoperto da una Ricerca per Tema ha lo
// Stato «come riportato» finché una Ricerca per Fonte ufficiale non lo conferma.
// Vocabolario: vedi GLOSSARY.md

export function statoVerificato(statoConfermatoIl: Date | null): boolean {
  return statoConfermatoIl !== null;
}
