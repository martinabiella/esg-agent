import { and, asc, eq } from "drizzle-orm";
import { db } from "./index";
import { attoNormativo } from "./schema";

// Gli Atti segnati Non rilevante: restano consultabili qui e si possono ripristinare.
export async function elencoNonRilevanti() {
  const [righe] = await db.batch([
    db
      .select({
        id: attoNormativo.id,
        titolo: attoNormativo.titolo,
        identificativo: attoNormativo.identificativoUfficiale,
        giurisdizione: attoNormativo.giurisdizione,
        stato: attoNormativo.stato,
      })
      .from(attoNormativo)
      .where(eq(attoNormativo.nonRilevante, true))
      .orderBy(asc(attoNormativo.titolo), asc(attoNormativo.id)),
  ]);
  return righe;
}

// Toglie il flag. false se l'Atto non esiste o non era Non rilevante (ripristinato da qualcun altro).
export async function ripristinaAtto(id: number): Promise<boolean> {
  const [righe] = await db.batch([
    db
      .update(attoNormativo)
      .set({ nonRilevante: false })
      .where(and(eq(attoNormativo.id, id), eq(attoNormativo.nonRilevante, true)))
      .returning({ id: attoNormativo.id }),
  ]);
  return righe.length > 0;
}
