import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "./index";
import { attoNormativo, notizia } from "./schema";
import { modelloIlike } from "@/lib/ricerca";

export type RisultatiRicerca = {
  atti: { id: number; titolo: string; identificativo: string | null; stato: string; giurisdizione: string }[];
  notizie: { id: number; titolo: string; fonte: string; data: string | null }[];
};

const MAX_RISULTATI = 12;

// Atti (titolo, identificativo ufficiale, riassunto) e Notizie (titolo, testata, riassunto)
// che contengono il testo, senza distinguere le maiuscole. Gli Atti Non rilevanti non compaiono.
export async function cercaAttiENotizie(testo: string): Promise<RisultatiRicerca> {
  const modello = modelloIlike(testo);
  const [atti, notizie] = await Promise.all([
    db
      .select({
        id: attoNormativo.id,
        titolo: attoNormativo.titolo,
        identificativo: attoNormativo.identificativoUfficiale,
        stato: attoNormativo.stato,
        giurisdizione: attoNormativo.giurisdizione,
      })
      .from(attoNormativo)
      .where(
        and(
          eq(attoNormativo.nonRilevante, false),
          or(
            ilike(attoNormativo.titolo, modello),
            ilike(attoNormativo.identificativoUfficiale, modello),
            ilike(attoNormativo.summary, modello),
          ),
        ),
      )
      .orderBy(desc(attoNormativo.aggiornatoIl), desc(attoNormativo.id))
      .limit(MAX_RISULTATI),
    db
      .select({ id: notizia.id, titolo: notizia.titolo, fonte: notizia.fonte, data: notizia.data })
      .from(notizia)
      .where(or(ilike(notizia.titolo, modello), ilike(notizia.fonte, modello), ilike(notizia.riassunto, modello)))
      .orderBy(desc(notizia.creatoIl), desc(notizia.id))
      .limit(MAX_RISULTATI),
  ]);
  return { atti, notizie };
}
