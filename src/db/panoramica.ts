import { and, desc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { db } from "./index";
import { impattoPerAtto, type ImpattoConClienti } from "./applicabilita";
import { righeAvviso } from "./avviso-di-conferma";
import { attoNormativo, attoTema, fonte, notizia, notiziaAtto, statoStorico, tema } from "./schema";
import { costruisciAvviso, limiteNotizieAvviso } from "@/lib/avviso-di-conferma";
import {
  conteggiPerTema,
  costruisciCard,
  intervalloPeriodo,
  ordinaCard,
  type CardNovita,
  type Periodo,
  type RigheNovita,
  type TemaConConteggio,
} from "@/lib/panoramica";

export type CardPanoramica = CardNovita & {
  tipo: string;
  giurisdizione: string;
  stato: string;
  // Fonte da cui l'agente ha scoperto l'Atto; null per gli Atti inseriti a mano.
  fonteNome: string | null;
  temi: number[];
  impatto: ImpattoConClienti;
};

export type NotiziaNuovaNormativa = { id: number; titolo: string; fonte: string; data: string | null };

export type AttoInArrivo = { id: number; titolo: string; stato: string; giurisdizione: string };

export type Panoramica = {
  card: CardPanoramica[];
  temi: TemaConConteggio[];
  // Clienti toccati da almeno una card, senza doppi conteggi.
  clientiToccati: number;
  daControllare: number;
  notizieSenzaAtto: NotiziaNuovaNormativa[];
  inArrivo: AttoInArrivo[];
};

const inizioGiorno = (d: string) => new Date(`${d}T00:00:00.000Z`);
const fineGiorno = (d: string) => new Date(`${d}T23:59:59.999Z`);

async function righeNovita(periodo: Periodo, adesso: Date, ultimaVisita: Date | null): Promise<RigheNovita> {
  const { da, a } = intervalloPeriodo(periodo, adesso, ultimaVisita);
  const daMomento = periodo === "visita" ? ultimaVisita ?? limiteNotizieAvviso(adesso) : inizioGiorno(da);
  const fineMomento = periodo === "visita" ? adesso : fineGiorno(a);
  const recenti = new Date(Math.max(limiteNotizieAvviso(adesso).getTime(), daMomento.getTime()));
  const [nuoviAtti, cambiDiStato, notizie] = await Promise.all([
    db
      .select({
        attoId: attoNormativo.id,
        titolo: attoNormativo.titolo,
        creatoIl: attoNormativo.creatoIl,
        provenienza: attoNormativo.provenienzaContenuti,
      })
      .from(attoNormativo)
      .where(
        and(
          gte(attoNormativo.creatoIl, daMomento),
          lte(attoNormativo.creatoIl, fineMomento),
          eq(attoNormativo.nonRilevante, false),
        ),
      ),
    db
      .select({
        id: statoStorico.id,
        attoId: statoStorico.attoId,
        titolo: attoNormativo.titolo,
        stato: statoStorico.stato,
        data: statoStorico.data,
        vistoIl: statoStorico.vistoIl,
      })
      .from(statoStorico)
      .innerJoin(attoNormativo, eq(attoNormativo.id, statoStorico.attoId))
      .where(
        and(
          eq(statoStorico.provenienza, "agente"),
          gte(statoStorico.rilevatoIl, daMomento),
          lte(statoStorico.rilevatoIl, adesso),
          eq(attoNormativo.nonRilevante, false),
        ),
      ),
    db
      .select({
        notiziaId: notizia.id,
        notiziaTitolo: notizia.titolo,
        fonte: notizia.fonte,
        creataIl: notizia.creatoIl,
        segnalaNovita: notizia.segnalaNovita,
        controllataIl: notiziaAtto.controllataIl,
        attoId: attoNormativo.id,
        attoTitolo: attoNormativo.titolo,
      })
      .from(notiziaAtto)
      .innerJoin(notizia, eq(notizia.id, notiziaAtto.notiziaId))
      .innerJoin(attoNormativo, eq(attoNormativo.id, notiziaAtto.attoId))
      .where(
        and(
          gte(notizia.creatoIl, daMomento),
          lte(notizia.creatoIl, fineMomento),
          eq(attoNormativo.nonRilevante, false),
        ),
      ),
  ]);
  return {
    nuoviAtti: nuoviAtti.map((n) => ({
      attoId: n.attoId,
      titolo: n.titolo,
      creatoIl: n.creatoIl.toISOString(),
      daAgente: n.provenienza === "agente",
    })),
    cambiDiStato: cambiDiStato.map((c) => ({ ...c, visto: c.vistoIl !== null })),
    notizie: notizie.map((n) => ({
      notiziaId: n.notiziaId,
      notiziaTitolo: n.notiziaTitolo,
      fonte: n.fonte,
      creataIl: n.creataIl.toISOString(),
      attoId: n.attoId,
      attoTitolo: n.attoTitolo,
      daControllare: n.segnalaNovita && n.controllataIl === null && n.creataIl >= recenti,
      controllata: n.controllataIl !== null,
    })),
  };
}

// Il contenuto della home: le Novità del periodo e tutto ciò che è ancora da controllare
// (Avviso di conferma), una card per Atto, più le Notizie su norme non ancora nel catalogo.
export async function panoramica(periodo: Periodo, adesso: Date = new Date(), ultimaVisita: Date | null = null): Promise<Panoramica> {
  const [novita, righe, elencoTemi, inArrivo] = await Promise.all([
    righeNovita(periodo, adesso, ultimaVisita),
    righeAvviso(),
    db.select().from(tema),
    db
      .select({
        id: attoNormativo.id,
        titolo: attoNormativo.titolo,
        stato: attoNormativo.stato,
        giurisdizione: attoNormativo.giurisdizione,
      })
      .from(attoNormativo)
      .where(
        and(
          eq(attoNormativo.nonRilevante, false),
          inArray(attoNormativo.stato, ["proposta", "in_discussione"]),
        ),
      )
      .orderBy(desc(attoNormativo.aggiornatoIl), desc(attoNormativo.id))
      .limit(4),
  ]);

  const avviso = costruisciAvviso(righe);
  const base = costruisciCard(novita, avviso);
  const attoIds = base.map((c) => c.attoId);

  const [impatto, dettagli, temiAtti, senzaAtto] = await Promise.all([
    impattoPerAtto(attoIds),
    attoIds.length === 0
      ? []
      : db
          .select({
            id: attoNormativo.id,
            tipo: attoNormativo.tipo,
            giurisdizione: attoNormativo.giurisdizione,
            stato: attoNormativo.stato,
            fonteNome: fonte.nome,
          })
          .from(attoNormativo)
          .leftJoin(fonte, eq(fonte.id, attoNormativo.fonteId))
          .where(and(inArray(attoNormativo.id, attoIds), ne(attoNormativo.nonRilevante, true))),
    attoIds.length === 0 ? [] : db.select().from(attoTema).where(inArray(attoTema.attoId, attoIds)),
    avviso.notizie.length === 0
      ? []
      : db
          .select({ id: notizia.id, titolo: notizia.titolo, fonte: notizia.fonte, data: notizia.data })
          .from(notizia)
          .where(
            inArray(
              notizia.id,
              avviso.notizie.map((n) => n.id),
            ),
          )
          .orderBy(desc(notizia.creatoIl), desc(notizia.id)),
  ]);

  const dettaglioPerAtto = new Map(dettagli.map((d) => [d.id, d]));
  const temiPerAtto = new Map<number, number[]>();
  for (const t of temiAtti) temiPerAtto.set(t.attoId, [...(temiPerAtto.get(t.attoId) ?? []), t.temaId]);

  const ordinate = ordinaCard(base, impatto)
    // Un Atto diventato Non rilevante mentre si leggeva non ha più dettagli: non compare.
    .filter((c) => dettaglioPerAtto.has(c.attoId))
    .map((c): CardPanoramica => {
      const d = dettaglioPerAtto.get(c.attoId)!;
      return {
        ...c,
        tipo: d.tipo,
        giurisdizione: d.giurisdizione,
        stato: d.stato,
        fonteNome: d.fonteNome,
        temi: temiPerAtto.get(c.attoId) ?? [],
        impatto: impatto.get(c.attoId) ?? { applicabili: 0, daVerificare: 0, clienti: [] },
      };
    });

  const clientiToccati = new Set(ordinate.flatMap((c) => c.impatto.clienti.map((cl) => cl.id)));
  return {
    card: ordinate,
    temi: conteggiPerTema(elencoTemi, temiPerAtto, ordinate.map((c) => c.attoId)),
    clientiToccati: clientiToccati.size,
    daControllare: ordinate.filter((c) => c.daControllare).length + senzaAtto.length,
    notizieSenzaAtto: senzaAtto,
    inArrivo,
  };
}
