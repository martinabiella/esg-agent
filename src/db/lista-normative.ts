import { and, asc, count, desc, eq, ilike, inArray, ne, or, type SQL } from "drizzle-orm";
import { db } from "./index";
import { collegatoA } from "./atti";
import { impattoPerAtto, type ImpattoConClienti } from "./applicabilita";
import { attoNormativo, attoSettore, attoTema, settore, statoStorico, tema } from "./schema";
import type { ColonnaAtti, FiltriAtti } from "@/lib/filtri-atti";
import { paginazione, PER_PAGINA, type Ordine, type Paginazione } from "@/lib/elenco";
import { modelloIlike } from "@/lib/ricerca";

export type RigaNormativa = {
  id: number;
  titolo: string;
  identificativo: string | null;
  giurisdizione: "ue" | "italia";
  tipo: string;
  stato: (typeof attoNormativo.$inferSelect)["stato"];
  // Da quando l'Atto è nello Stato attuale (AAAA-MM-GG), se lo storico lo dice.
  statoDal: string | null;
  tuttiISettori: boolean;
  // Contenuti generati dall'agente e Criteri non ancora confermati.
  daConfermare: boolean;
  settori: { id: number; nome: string }[];
  temi: { id: number; nome: string }[];
  impatto: ImpattoConClienti;
};

export type ListaNormative = {
  righe: RigaNormativa[];
  totale: number;
  paginazione: Paginazione;
  // Per i tab: quanti Atti per Stato con gli altri filtri applicati, e il totale senza abrogati.
  perStato: Partial<Record<RigaNormativa["stato"], number>>;
  senzaAbrogati: number;
};

// Le condizioni comuni, senza quella sullo Stato: servono anche a contare gli Atti di ogni tab.
function condizioniBase(filtri: FiltriAtti): SQL[] {
  const c: SQL[] = [eq(attoNormativo.nonRilevante, false)];
  if (filtri.settoreId !== undefined) {
    c.push(
      or(eq(attoNormativo.tuttiISettori, true), collegatoA(attoSettore, attoSettore.settoreId, filtri.settoreId))!,
    );
  }
  if (filtri.temaId !== undefined) c.push(collegatoA(attoTema, attoTema.temaId, filtri.temaId));
  if (filtri.q !== undefined) {
    const m = modelloIlike(filtri.q);
    c.push(or(ilike(attoNormativo.titolo, m), ilike(attoNormativo.identificativoUfficiale, m))!);
  }
  return c;
}

function ordinamento(ordine: Ordine<ColonnaAtti>): SQL[] {
  const colonna = {
    titolo: attoNormativo.titolo,
    // Gli enum di Postgres si ordinano nell'ordine in cui sono dichiarati: proposta → in vigore.
    stato: attoNormativo.stato,
    aggiornamento: attoNormativo.aggiornatoIl,
  }[ordine.colonna];
  return [ordine.discendente ? desc(colonna) : asc(colonna), asc(attoNormativo.id)];
}

// Una pagina dell'elenco Normative, con ciò che serve a disegnare le righe e i tab.
export async function listaNormative(
  filtri: FiltriAtti,
  paginaRichiesta: number,
  ordine: Ordine<ColonnaAtti>,
): Promise<ListaNormative> {
  const base = condizioniBase(filtri);
  const condizioniElenco = [...base, filtri.stato ? eq(attoNormativo.stato, filtri.stato) : ne(attoNormativo.stato, "abrogato")];

  const [[conteggio], perStatoRighe] = await Promise.all([
    db.select({ n: count() }).from(attoNormativo).where(and(...condizioniElenco)),
    db
      .select({ stato: attoNormativo.stato, n: count() })
      .from(attoNormativo)
      .where(and(...base))
      .groupBy(attoNormativo.stato),
  ]);
  const totale = conteggio.n;
  const pag = paginazione(totale, paginaRichiesta, PER_PAGINA);
  const perStato = Object.fromEntries(perStatoRighe.map((r) => [r.stato, r.n])) as ListaNormative["perStato"];
  const senzaAbrogati = perStatoRighe.filter((r) => r.stato !== "abrogato").reduce((s, r) => s + r.n, 0);

  const atti = await db
    .select({
      id: attoNormativo.id,
      titolo: attoNormativo.titolo,
      identificativo: attoNormativo.identificativoUfficiale,
      giurisdizione: attoNormativo.giurisdizione,
      tipo: attoNormativo.tipo,
      stato: attoNormativo.stato,
      tuttiISettori: attoNormativo.tuttiISettori,
      provenienza: attoNormativo.provenienzaContenuti,
      criteriConfermati: attoNormativo.criteriConfermati,
    })
    .from(attoNormativo)
    .where(and(...condizioniElenco))
    .orderBy(...ordinamento(ordine))
    .limit(PER_PAGINA)
    .offset(pag.offset);

  if (atti.length === 0) return { righe: [], totale, paginazione: pag, perStato, senzaAbrogati };

  const ids = atti.map((a) => a.id);
  const [settori, temi, storico, impatto] = await Promise.all([
    db
      .select({ attoId: attoSettore.attoId, id: settore.id, nome: settore.nome })
      .from(attoSettore)
      .innerJoin(settore, eq(settore.id, attoSettore.settoreId))
      .where(inArray(attoSettore.attoId, ids))
      .orderBy(asc(settore.nome)),
    db
      .select({ attoId: attoTema.attoId, id: tema.id, nome: tema.nome })
      .from(attoTema)
      .innerJoin(tema, eq(tema.id, attoTema.temaId))
      .where(inArray(attoTema.attoId, ids))
      .orderBy(asc(tema.nome)),
    db
      .select({ attoId: statoStorico.attoId, stato: statoStorico.stato, data: statoStorico.data })
      .from(statoStorico)
      .where(inArray(statoStorico.attoId, ids))
      .orderBy(desc(statoStorico.data), desc(statoStorico.id)),
    impattoPerAtto(ids),
  ]);

  const raggruppa = <T extends { attoId: number }>(righe: T[]) => {
    const m = new Map<number, T[]>();
    for (const r of righe) m.set(r.attoId, [...(m.get(r.attoId) ?? []), r]);
    return m;
  };
  const settoriPerAtto = raggruppa(settori);
  const temiPerAtto = raggruppa(temi);
  const storicoPerAtto = raggruppa(storico);

  const righe = atti.map((a): RigaNormativa => {
    // Il primo ingresso nello Stato attuale, dalla voce più vecchia di quel Stato.
    const dellAttuale = (storicoPerAtto.get(a.id) ?? []).filter((s) => s.stato === a.stato);
    return {
      id: a.id,
      titolo: a.titolo,
      identificativo: a.identificativo,
      giurisdizione: a.giurisdizione,
      tipo: a.tipo,
      stato: a.stato,
      statoDal: dellAttuale.length > 0 ? dellAttuale[dellAttuale.length - 1].data : null,
      tuttiISettori: a.tuttiISettori,
      daConfermare: a.provenienza === "agente" && !a.criteriConfermati,
      settori: (settoriPerAtto.get(a.id) ?? []).map(({ id, nome }) => ({ id, nome })),
      temi: (temiPerAtto.get(a.id) ?? []).map(({ id, nome }) => ({ id, nome })),
      impatto: impatto.get(a.id) ?? { applicabili: 0, daVerificare: 0, clienti: [] },
    };
  });
  return { righe, totale, paginazione: pag, perStato, senzaAbrogati };
}
