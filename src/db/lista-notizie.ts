import { and, asc, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "./index";
import { attoNormativo, notizia, notiziaAtto } from "./schema";
import { limiteNotizieAvviso } from "@/lib/avviso-di-conferma";
import { paginazione, PER_PAGINA, type Ordine, type Paginazione } from "@/lib/elenco";
import type { ColonnaNotizie, FiltriNotizie } from "@/lib/filtri-notizie";
import { modelloIlike } from "@/lib/ricerca";

export type RigaNotizia = {
  id: number;
  titolo: string;
  fonte: string;
  data: string | null;
  segnalaNovita: boolean;
  // Una persona deve ancora controllarla (stesse regole dell'Avviso di conferma).
  daControllare: boolean;
  atti: { id: number; titolo: string }[];
};

export type ListaNotizie = {
  righe: RigaNotizia[];
  totale: number;
  paginazione: Paginazione;
  // Per i tab, con la ricerca applicata.
  perVista: { tutte: number; controllare: number; novita: number };
};

// Da controllare = segnala una novità, trovata negli ultimi 30 giorni, e (senza Atti collegati)
// non ancora controllata, oppure (con Atti) almeno un Atto rilevante non ancora controllato.
// È la stessa definizione dell'Avviso di conferma (src/db/avviso-di-conferma.ts).
// I riferimenti alla Notizia sono scritti per esteso ("notizia"."id"): in un sql`` Drizzle toglie
// il nome della tabella e dentro una sotto-query un semplice "id" sceglierebbe quello di un'altra.
function daControllare(adesso: Date): SQL<boolean> {
  const recenti = limiteNotizieAvviso(adesso).toISOString();
  return sql<boolean>`(
    "notizia"."segnala_novita" AND "notizia"."creato_il" >= ${recenti}::timestamp AND (
      (NOT EXISTS (SELECT 1 FROM notizia_atto na WHERE na.notizia_id = "notizia"."id") AND "notizia"."controllata_il" IS NULL)
      OR EXISTS (
        SELECT 1 FROM notizia_atto na JOIN atto_normativo a ON a.id = na.atto_id
        WHERE na.notizia_id = "notizia"."id" AND na.controllata_il IS NULL AND a.non_rilevante = false
      )
    )
  )`;
}

export async function listaNotizie(
  filtri: FiltriNotizie,
  paginaRichiesta: number,
  ordine: Ordine<ColonnaNotizie>,
  adesso: Date = new Date(),
): Promise<ListaNotizie> {
  const base: SQL[] = [];
  if (filtri.q !== null) {
    const m = modelloIlike(filtri.q);
    base.push(or(ilike(notizia.titolo, m), ilike(notizia.fonte, m), ilike(notizia.riassunto, m))!);
  }
  const controllare = daControllare(adesso);
  const perVistaCondizione: Record<string, SQL | undefined> = {
    tutte: undefined,
    controllare,
    novita: eq(notizia.segnalaNovita, true),
  };

  const conta = async (vista: string) =>
    (await db.select({ n: count() }).from(notizia).where(and(...base, perVistaCondizione[vista])))[0].n;
  const [tutte, daVerificare, novita] = await Promise.all([conta("tutte"), conta("controllare"), conta("novita")]);
  const perVista = { tutte, controllare: daVerificare, novita };
  const totale = perVista[filtri.vista];
  const pag = paginazione(totale, paginaRichiesta, PER_PAGINA);

  const colonna = ordine.colonna === "titolo" ? notizia.titolo : notizia.data;
  const ordinamento =
    ordine.colonna === "data"
      ? [ordine.discendente ? sql`${notizia.data} desc nulls last` : sql`${notizia.data} asc nulls last`]
      : [ordine.discendente ? desc(colonna) : asc(colonna)];

  const righe = await db
    .select({
      id: notizia.id,
      titolo: notizia.titolo,
      fonte: notizia.fonte,
      data: notizia.data,
      segnalaNovita: notizia.segnalaNovita,
      daControllare: controllare,
    })
    .from(notizia)
    .where(and(...base, perVistaCondizione[filtri.vista]))
    .orderBy(...ordinamento, asc(notizia.titolo), asc(notizia.id))
    .limit(PER_PAGINA)
    .offset(pag.offset);

  if (righe.length === 0) return { righe: [], totale, paginazione: pag, perVista };

  const collegamenti = await db
    .select({ notiziaId: notiziaAtto.notiziaId, id: attoNormativo.id, titolo: attoNormativo.titolo })
    .from(notiziaAtto)
    .innerJoin(attoNormativo, eq(attoNormativo.id, notiziaAtto.attoId))
    .where(inArray(notiziaAtto.notiziaId, righe.map((r) => r.id)))
    .orderBy(asc(attoNormativo.titolo));
  const perNotizia = new Map<number, { id: number; titolo: string }[]>();
  for (const c of collegamenti) {
    perNotizia.set(c.notiziaId, [...(perNotizia.get(c.notiziaId) ?? []), { id: c.id, titolo: c.titolo }]);
  }
  return {
    righe: righe.map((r) => ({ ...r, atti: perNotizia.get(r.id) ?? [] })),
    totale,
    paginazione: pag,
    perVista,
  };
}

