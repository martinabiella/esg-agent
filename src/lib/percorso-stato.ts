// Vocabolario: vedi GLOSSARY.md (Stato, Provenienza, Fonte)
//
// Il «Percorso dello Stato» di un Atto: le quattro tappe (proposta, in discussione, approvato,
// in vigore) con la data in cui l'Atto vi è arrivato e chi l'ha registrata.

import { FASI_STATO, faseStato } from "./panoramica";

export type VoceStorico = { stato: string; data: string; provenienza: string };

export type TappaPercorso = {
  stato: (typeof FASI_STATO)[number];
  // «adesso» = tappa attuale; «passata» = già superata; «futura» = non ancora raggiunta.
  condizione: "passata" | "adesso" | "futura";
  // Data (AAAA-MM-GG) del primo ingresso nella tappa, se registrata.
  data: string | null;
  provenienza: string | null;
};

export type PercorsoStato = {
  tappe: TappaPercorso[];
  // Per gli Atti abrogati il percorso si ferma: nessuna tappa è «adesso».
  abrogatoDal: string | null;
  // Un Atto in vigore con modifiche: la data dell'ultima modifica.
  modificatoDal: string | null;
};

// Lo storico può essere in qualsiasi ordine: conta il primo ingresso in ogni Stato.
export function costruisciPercorso(statoAttuale: string, storico: readonly VoceStorico[]): PercorsoStato {
  const fase = faseStato(statoAttuale);
  const ordinato = [...storico].sort((a, b) => a.data.localeCompare(b.data));
  const primo = (stato: string) => ordinato.find((v) => v.stato === stato);
  const ultimo = (stato: string) => [...ordinato].reverse().find((v) => v.stato === stato);

  const tappe = FASI_STATO.map((stato, i): TappaPercorso => {
    const voce = primo(stato);
    return {
      stato,
      condizione: fase === null || i + 1 < fase ? "passata" : i + 1 === fase ? "adesso" : "futura",
      data: voce?.data ?? null,
      provenienza: voce?.provenienza ?? null,
    };
  });
  // Un Atto abrogato: tutte le tappe raggiunte sono passate, quelle mai raggiunte restano future.
  if (fase === null) {
    for (const t of tappe) if (t.data === null) t.condizione = "futura";
  }
  return {
    tappe,
    abrogatoDal: statoAttuale === "abrogato" ? (ultimo("abrogato")?.data ?? null) : null,
    modificatoDal: statoAttuale === "modificato" ? (ultimo("modificato")?.data ?? null) : null,
  };
}
