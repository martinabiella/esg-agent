import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "./index";
import { impattoPerAtto } from "./applicabilita";
import { attoNormativo, attoTema, notizia, notiziaAtto, tema } from "./schema";
import { proponiPulizia, type CandidatoPulizia, type GruppoPulizia } from "@/lib/pulizia";

// «Creato dall'agente e mai confermato né modificato»: confermare o modificare un Atto
// porta la provenienza dei contenuti a «persona».
const daPulire = and(eq(attoNormativo.provenienzaContenuti, "agente"), eq(attoNormativo.nonRilevante, false));

export async function attiDellAgenteNonConfermati(): Promise<Omit<CandidatoPulizia, "clientiToccati">[]> {
  // Gli alias fanno uscire le stesse chiavi anche dai test, che leggono le righe grezze.
  const [atti, temi, notizie] = await db.batch([
    db
      .select({ id: attoNormativo.id, titolo: attoNormativo.titolo, stato: attoNormativo.stato })
      .from(attoNormativo)
      .where(daPulire)
      .orderBy(asc(attoNormativo.titolo), asc(attoNormativo.id)),
    db
      .select({ attoId: sql<number>`${attoTema.attoId}`.as("attoId"), nome: tema.nome, monitorato: tema.monitorato })
      .from(attoTema)
      .innerJoin(tema, eq(tema.id, attoTema.temaId))
      .innerJoin(attoNormativo, eq(attoNormativo.id, attoTema.attoId))
      .where(daPulire)
      .orderBy(asc(tema.nome)),
    db
      .select({ attoId: sql<number>`${notiziaAtto.attoId}`.as("attoId"), id: notizia.id, titolo: notizia.titolo, oggetto: notiziaAtto.oggetto })
      .from(notiziaAtto)
      .innerJoin(notizia, eq(notizia.id, notiziaAtto.notiziaId))
      .innerJoin(attoNormativo, eq(attoNormativo.id, notiziaAtto.attoId))
      .where(daPulire)
      .orderBy(asc(notizia.id)),
  ]);
  return atti.map((a) => ({
    ...a,
    temi: temi.filter((t) => t.attoId === a.id).map(({ nome, monitorato }) => ({ nome, monitorato })),
    notizie: notizie.filter((n) => n.attoId === a.id).map(({ id, titolo, oggetto }) => ({ id, titolo, oggetto })),
  }));
}

export async function proposteDiPulizia(): Promise<GruppoPulizia[]> {
  const atti = await attiDellAgenteNonConfermati();
  const impatto = await impattoPerAtto(atti.map((a) => a.id));
  return proponiPulizia(
    atti.map((a) => {
      const i = impatto.get(a.id);
      return { ...a, clientiToccati: i ? i.applicabili + i.daVerificare : 0 };
    }),
  );
}

// Segna Non rilevanti gli Atti scelti, ma solo se sono ancora proposti: se nel frattempo una
// persona ne ha confermato uno, resta com'è. Restituisce quanti ne ha segnati.
export async function segnaNonRilevanti(ids: readonly number[]): Promise<number> {
  if (ids.length === 0) return 0;
  const [righe] = await db.batch([
    db
      .update(attoNormativo)
      .set({ nonRilevante: true })
      .where(and(inArray(attoNormativo.id, [...ids]), daPulire))
      .returning({ id: attoNormativo.id }),
  ]);
  return righe.length;
}
