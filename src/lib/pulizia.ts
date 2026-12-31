// Vocabolario: vedi GLOSSARY.md (Non rilevante, Atto oggetto, Tema)
//
// Criteri con cui la pagina di pulizia propone Atti dell'agente da segnare Non rilevanti.
// I dati arrivano da src/db/pulizia.ts.

export type MotivoPulizia = "nessun_tema" | "per_citazione" | "nessun_cliente";

export const MOTIVI_PULIZIA: readonly MotivoPulizia[] = ["nessun_tema", "per_citazione", "nessun_cliente"];

export type CandidatoPulizia = {
  id: number;
  titolo: string;
  // Gli Atti abrogati non si valutano per i Clienti: clientiToccati vale zero ma non è un motivo.
  stato: string;
  temi: { nome: string; monitorato: boolean }[];
  // oggetto null = non si sa (collegamenti precedenti alla #75 o fatti da una persona).
  notizie: { id: number; titolo: string; oggetto: boolean | null }[];
  // Clienti a cui l'Atto si applica o è da verificare.
  clientiToccati: number;
};

export type GruppoPulizia = { motivo: MotivoPulizia; atti: CandidatoPulizia[] };

const criteri: Record<MotivoPulizia, (c: CandidatoPulizia) => boolean> = {
  nessun_tema: (c) => !c.temi.some((t) => t.monitorato),
  // «Solo citato» vale anche quando non si sa: finché nessuna Notizia lo dà per oggetto,
  // la persona decide guardando le Notizie collegate.
  per_citazione: (c) => c.notizie.length > 0 && !c.notizie.some((n) => n.oggetto === true),
  nessun_cliente: (c) => c.stato !== "abrogato" && c.clientiToccati === 0,
};

// Un Atto con più motivi compare in ogni gruppo pertinente.
export function proponiPulizia(candidati: readonly CandidatoPulizia[]): GruppoPulizia[] {
  return MOTIVI_PULIZIA.map((motivo) => ({ motivo, atti: candidati.filter(criteri[motivo]) }));
}
