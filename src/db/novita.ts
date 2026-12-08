import { and, eq, exists, gte, or, sql } from "drizzle-orm";
import { db } from "./index";
import { attoNormativo, notizia, notiziaAtto, statoStorico } from "./schema";

// Una Novità (vedi GLOSSARY.md) per lo storico: cosa ha rilevato l'agente nel periodo,
// anche se una persona l'ha già controllata. `data` è un giorno ISO (AAAA-MM-GG).
export type Novita =
  | { tipo: "atto"; attoId: number; titolo: string; data: string }
  | { tipo: "stato"; attoId: number; titolo: string; stato: typeof statoStorico.$inferSelect.stato; data: string }
  | { tipo: "notizia"; notiziaId: number; titolo: string; fonte: string; data: string };

const GIORNO_MS = 24 * 60 * 60 * 1000;
const giorno = (d: Date) => d.toISOString().slice(0, 10);

export async function novitaDelPeriodo(giorni: number, ora: Date): Promise<Novita[]> {
  // Tutti e tre i confronti sono per giorno intero, così il bordo del periodo è lo stesso.
  const dalGiorno = giorno(new Date(ora.getTime() - giorni * GIORNO_MS));
  // Alias espliciti: le righe tornano con gli stessi nomi su ogni driver.
  // db.batch anche per le letture: un solo round-trip.
  const [atti, cambi, notizie] = await db.batch([
    db
      .select({
        attoId: sql<number>`${attoNormativo.id}`.as("atto_id"),
        titolo: attoNormativo.titolo,
        data: sql<string>`to_char(${attoNormativo.creatoIl}, 'YYYY-MM-DD')`.as("data"),
      })
      .from(attoNormativo)
      .where(
        and(
          eq(attoNormativo.creatoDallAgente, true),
          eq(attoNormativo.nonRilevante, false),
          sql`${attoNormativo.creatoIl}::date >= ${dalGiorno}`,
        ),
      ),
    // Limite noto: la data di un cambio di Stato è il giorno riportato dalla Fonte, non quello in cui
    // l'agente l'ha rilevato (stato_storico non ha un istante di rilevamento): un cambio vecchio
    // trovato oggi compare solo nei periodi che arrivano fino a quel giorno.
    db
      .select({
        attoId: sql<number>`${statoStorico.attoId}`.as("atto_id"),
        titolo: attoNormativo.titolo,
        stato: statoStorico.stato,
        data: sql<string>`to_char(${statoStorico.data}, 'YYYY-MM-DD')`.as("data"),
      })
      .from(statoStorico)
      .innerJoin(attoNormativo, eq(attoNormativo.id, statoStorico.attoId))
      .where(
        and(
          eq(statoStorico.provenienza, "agente"),
          eq(attoNormativo.nonRilevante, false),
          gte(statoStorico.data, dalGiorno),
        ),
      ),
    // Notizie dell'agente collegate ad almeno un Atto che non sia Non rilevante:
    // una riga per Notizia, qualunque sia il numero di Atti. L'origine è `provenienza_contenuti`;
    // `segnala_novita` (lo imposta solo l'agente) la copre se una persona ha modificato la Notizia.
    db
      .select({
        notiziaId: sql<number>`${notizia.id}`.as("notizia_id"),
        titolo: notizia.titolo,
        fonte: notizia.fonte,
        data: sql<string>`to_char(${notizia.creatoIl}, 'YYYY-MM-DD')`.as("data"),
      })
      .from(notizia)
      .where(
        and(
          or(eq(notizia.provenienzaContenuti, "agente"), eq(notizia.segnalaNovita, true)),
          sql`${notizia.creatoIl}::date >= ${dalGiorno}`,
          exists(
            db
              .select({ x: sql`1` })
              .from(notiziaAtto)
              .innerJoin(attoNormativo, eq(attoNormativo.id, notiziaAtto.attoId))
              .where(and(eq(notiziaAtto.notiziaId, notizia.id), eq(attoNormativo.nonRilevante, false))),
          ),
        ),
      ),
  ]);
  const tutte: Novita[] = [
    ...atti.map((a): Novita => ({ tipo: "atto", ...a })),
    ...cambi.map((c): Novita => ({ tipo: "stato", ...c })),
    ...notizie.map((n): Novita => ({ tipo: "notizia", ...n })),
  ];
  // Più recenti per prime; a parità di giorno resta l'ordine Atti, Stati, Notizie.
  return tutte.sort((a, b) => b.data.localeCompare(a.data));
}
