import { dominio } from "@/lib/ricerca-fonte";
import { and, asc, desc, eq, exists, gt, gte, inArray, isNotNull, isNull, lt, max, ne, sql } from "drizzle-orm";
import { db } from "./index";
import { fontiDaControllare } from "./fonti";
import { attoNormativo, attoTema, chiaveNomeFonte, esecuzioneRicerca, fonte, settore, tema } from "./schema";
import type {
  ArchivioEsecuzioni,
  AperturaEsecuzione,
  NuovaEsecuzione,
  RiferimentoRicerca,
  TemaDaControllare,
  UltimaEsecuzione,
} from "@/lib/esecuzione";
import { type AttoSeguito, ETICHETTA_GIURISDIZIONE, type IterDaControllare, STATI_SEGUITI, gruppiIter } from "@/lib/ricerca-iter";
import type { AttoDaCreare } from "@/lib/atti-nuovi";
import type { CambioApplicato, StatoConfermato } from "@/lib/cambi-di-stato";
import type { NotiziaDaSalvare } from "@/lib/ricerca-fonte";

export type Ricerca = typeof esecuzioneRicerca.$inferSelect;

// Ultima Ricerca riuscita (esito "completata") per una Fonte, o null se la
// Fonte non è mai stata controllata. Le Ricerche avviate prima dell'ultimo
// cambio di URL non contano: con un URL nuovo la Fonte riparte da "mai
// controllata". Serve a segnalare le Fonti che l'agente non riesce a
// controllare e a calcolare la finestra temporale delle Ricerche.
export async function ultimaRicercaRiuscita(fonteId: number): Promise<Ricerca | null> {
  const [riga] = await db
    .select({ ricerca: esecuzioneRicerca })
    .from(esecuzioneRicerca)
    .innerJoin(fonte, eq(fonte.id, esecuzioneRicerca.fonteId))
    .where(
      and(
        eq(esecuzioneRicerca.fonteId, fonteId),
        eq(esecuzioneRicerca.esito, "completata"),
        gte(esecuzioneRicerca.avviataIl, fonte.urlModificatoIl),
      ),
    )
    .orderBy(desc(esecuzioneRicerca.avviataIl), desc(esecuzioneRicerca.id))
    .limit(1);
  return riga?.ricerca ?? null;
}

// Come ultimaRicercaRiuscita, per le Ricerche per Tema. Non c'è un URL che
// cambi: conta ogni Ricerca completata.
export async function ultimaRicercaRiuscitaPerTema(temaId: number): Promise<Ricerca | null> {
  const [riga] = await db
    .select()
    .from(esecuzioneRicerca)
    .where(
      and(
        eq(esecuzioneRicerca.tipo, "per_tema"),
        eq(esecuzioneRicerca.esito, "completata"),
        eq(esecuzioneRicerca.temaId, temaId),
      ),
    )
    .orderBy(desc(esecuzioneRicerca.avviataIl), desc(esecuzioneRicerca.id))
    .limit(1);
  return riga ?? null;
}

// Le Ricerche dell'ultima esecuzione, cioè quelle con l'avvio più recente
// (un'esecuzione le registra tutte con lo stesso avviata_il): per Fonte e per
// Tema, con il nome della Fonte o del Tema. null se non è mai partita una
// Ricerca. Con soloFonti, l'ultima Esecuzione che ha Ricerche per Fonte e solo
// quelle: è il riepilogo della pagina Fonti, che un'Esecuzione di soli Temi non
// deve sostituire.
export async function ultimaEsecuzione({ soloFonti = false }: { soloFonti?: boolean } = {}): Promise<UltimaEsecuzione | null> {
  const perFonte = soloFonti ? eq(esecuzioneRicerca.tipo, "per_fonte") : undefined;
  // Un solo giro in batch, come le altre query dell'archivio (e delle prove).
  const [righe] = await db.batch([
    db
    .select({
      avviataIl: esecuzioneRicerca.avviataIl,
      tipo: esecuzioneRicerca.tipo,
      fonte: sql<string | null>`coalesce(${fonte.nome}, ${tema.nome})`,
      esito: esecuzioneRicerca.esito,
      notizieCreate: esecuzioneRicerca.notizieCreate,
      attiCreati: esecuzioneRicerca.attiCreati,
      giurisdizione: esecuzioneRicerca.giurisdizione,
    })
    .from(esecuzioneRicerca)
    .leftJoin(fonte, eq(fonte.id, esecuzioneRicerca.fonteId))
    .leftJoin(tema, eq(tema.id, esecuzioneRicerca.temaId))
    .where(
      and(
        perFonte,
        eq(esecuzioneRicerca.avviataIl, db.select({ il: max(esecuzioneRicerca.avviataIl) }).from(esecuzioneRicerca).where(perFonte)),
      ),
    )
    .orderBy(asc(esecuzioneRicerca.tipo), asc(chiaveNomeFonte(fonte.nome)), asc(esecuzioneRicerca.giurisdizione), asc(esecuzioneRicerca.gruppo), asc(esecuzioneRicerca.id)),
  ]);
  if (righe.length === 0) return null;
  return {
    avviataIl: righe[0].avviataIl,
    ricerche: righe.map(({ tipo, fonte, esito, notizieCreate, attiCreati, giurisdizione }) => ({
      tipo,
      fonte: tipo === "per_iter" && giurisdizione ? `Iter ${ETICHETTA_GIURISDIZIONE[giurisdizione]}` : fonte,
      esito,
      notizieCreate,
      attiCreati,
    })),
  };
}

// ---- Archivio per l'agente (src/lib/ricerca-fonte.ts e src/lib/esecuzione.ts) ----
// Il driver neon-http non ha transazioni interattive: per più istruzioni
// atomiche si usa db.batch.

// Atti nuovi e Notizie dell'agente (provenienza_contenuti = 'agente') con
// collegamenti, poi la chiusura della Ricerca.
// La riga della Ricerca è bloccata (FOR UPDATE) e deve essere ancora in corso:
// un secondo recapito dello stesso evento, anche in contemporanea, non scrive
// nulla. Gli URL già presenti si saltano (vincolo unique su notizia.url) e così
// gli identificativi già presenti (anche con maiuscole o spazi diversi):
// due Ricerche che propongono lo stesso Atto ne creano uno. Un Atto nuovo nasce
// con Criteri non confermati e Stato non confermato, da una Fonte; solo gli
// Atti nati qui ricevono Settori (esistenti), Temi (creati se mancano, senza
// distinguere le maiuscole); lo Stato iniziale dell'Atto nuovo non entra nello
// storico. Si collegano alle Notizie solo Atti che esistono ancora e non sono
// Non rilevanti; ogni collegamento ricorda se l'Atto è l'oggetto della Notizia.
async function completaRicerca(
  id: number,
  notizie: NotiziaDaSalvare[],
  atti: AttoDaCreare[],
  cambi: CambioApplicato[],
  conferme: StatoConfermato[],
) {
  const righeConferme = conferme.map((c) => ({ atto_id: c.attoId, stato: c.stato }));
  const righeCambi = cambi.map((c) => ({ atto_id: c.attoId, stato: c.stato, data: c.data }));
  const righe = notizie.map((n) => ({
    titolo: n.titolo,
    fonte: n.pubblicataDa,
    data: n.data,
    url: n.url,
    riassunto: n.riassunto,
    segnala_novita: n.segnalaNovita,
    atti: n.atti.map((a) => ({ atto_id: a.attoId, oggetto: a.oggetto })),
    atti_nuovi: n.attiNuovi,
  }));
  const righeAtti = atti.map((a) => ({
    identificativo: a.identificativoUfficiale,
    titolo: a.titolo,
    giurisdizione: a.giurisdizione,
    tipo: a.tipo,
    stato: a.stato,
    summary: a.summary,
    url_testo: a.urlTesto,
    criteri_soglie: a.criteriSoglie,
    criteri_testo: a.criteriTesto,
    tutti_i_settori: a.tuttiISettori,
    settori: a.settori,
    temi: a.temi,
  }));
  const completa = db.execute<{ notizie_create: number; atti_creati: number; cambi_di_stato: number }>(sql`
    WITH ricerca_bloccata AS (
      SELECT id, fonte_id FROM esecuzione_ricerca
      WHERE id = ${id} AND esito = 'in_corso'
      FOR UPDATE
    ), dati_cambi AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(righeCambi)}::jsonb) AS c(atto_id int, stato stato, data date)
    ), cambi_validi AS (
      SELECT c.* FROM dati_cambi c
      JOIN atto_normativo a ON a.id = c.atto_id
      WHERE NOT a.non_rilevante AND a.stato <> 'abrogato'
        AND EXISTS (SELECT 1 FROM ricerca_bloccata)
        AND c.data > COALESCE((SELECT max(s.data) FROM stato_storico s WHERE s.atto_id = c.atto_id), '-infinity'::date)
    ), storico_nuovo AS (
      INSERT INTO stato_storico (atto_id, stato, data, provenienza, rilevato_il)
      SELECT atto_id, stato, data, 'agente'::provenienza, now() FROM cambi_validi
      ON CONFLICT (atto_id, stato, data) WHERE provenienza = 'agente' DO NOTHING
      RETURNING atto_id, stato, data
    ), stato_aggiornato AS (
      UPDATE atto_normativo a
      SET stato = u.stato, stato_confermato_il = now()
      FROM (
        SELECT DISTINCT ON (atto_id) atto_id, stato FROM storico_nuovo ORDER BY atto_id, data DESC
      ) u
      WHERE a.id = u.atto_id
      RETURNING a.id
    ), stato_confermato AS (
      UPDATE atto_normativo a
      SET stato_confermato_il = now()
      FROM (
        SELECT DISTINCT atto_id, stato FROM jsonb_to_recordset(${JSON.stringify(righeConferme)}::jsonb) AS j(atto_id int, stato stato)
      ) c
      WHERE a.id = c.atto_id AND a.stato = c.stato AND NOT a.non_rilevante AND a.stato <> 'abrogato'
        AND a.id NOT IN (SELECT atto_id FROM cambi_validi)
        AND EXISTS (SELECT 1 FROM ricerca_bloccata)
      RETURNING a.id
    ), dati_atti AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(righeAtti)}::jsonb) AS a(
        identificativo text, titolo text, giurisdizione giurisdizione, tipo tipo_atto, stato stato,
        summary text, url_testo text, criteri_soglie jsonb, criteri_testo text,
        tutti_i_settori boolean, settori int[], temi text[]
      )
    ), atti_nuovi AS (
      INSERT INTO atto_normativo
        (titolo, identificativo_ufficiale, giurisdizione, tipo, stato, summary, url_testo,
         criteri_soglie, criteri_testo, criteri_confermati, tutti_i_settori, non_rilevante,
         provenienza_contenuti, fonte_id, aggiornato_il)
      SELECT a.titolo, a.identificativo, a.giurisdizione, a.tipo, a.stato, a.summary, a.url_testo,
        a.criteri_soglie, a.criteri_testo, false, a.tutti_i_settori, false,
        'agente'::provenienza, r.fonte_id, now()
      FROM dati_atti a CROSS JOIN ricerca_bloccata r
      ON CONFLICT DO NOTHING
      RETURNING id, identificativo_ufficiale, giurisdizione
    ), inserisci_settori AS (
      INSERT INTO atto_settore (atto_id, settore_id)
      SELECT an.id, s.id
      FROM atti_nuovi an
      JOIN dati_atti a ON a.giurisdizione = an.giurisdizione AND a.identificativo = an.identificativo_ufficiale
      CROSS JOIN LATERAL unnest(a.settori) AS x(settore_id)
      JOIN settore s ON s.id = x.settore_id
      ON CONFLICT DO NOTHING
    ), inserisci_temi AS (
      INSERT INTO atto_tema (atto_id, tema_id)
      SELECT DISTINCT an.id, t.id
      FROM atti_nuovi an
      JOIN dati_atti a ON a.giurisdizione = an.giurisdizione AND a.identificativo = an.identificativo_ufficiale
      CROSS JOIN LATERAL unnest(a.temi) AS x(nome)
      -- Solo Temi esistenti: l'agente non ne crea (#72).
      JOIN tema t ON lower(t.nome) = lower(x.nome)
      ON CONFLICT DO NOTHING
    ), dati AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(righe)}::jsonb) AS n(
        titolo text, fonte text, data date, url text, riassunto text,
        segnala_novita boolean, atti jsonb, atti_nuovi jsonb
      )
    ), nuove AS (
      INSERT INTO notizia (titolo, fonte, data, url, riassunto, provenienza_contenuti, segnala_novita)
      SELECT titolo, fonte, data, url, riassunto, 'agente', segnala_novita
      FROM dati
      WHERE EXISTS (SELECT 1 FROM ricerca_bloccata)
      ON CONFLICT (url) DO NOTHING
      RETURNING id, url
    ), collegamenti AS (
      INSERT INTO notizia_atto (notizia_id, atto_id, oggetto)
      SELECT nuove.id, atto.id, citato.oggetto
      FROM nuove
      JOIN dati ON dati.url = nuove.url
      CROSS JOIN LATERAL jsonb_to_recordset(dati.atti) AS citato(atto_id int, oggetto boolean)
      JOIN atto_normativo atto ON atto.id = citato.atto_id AND NOT atto.non_rilevante
      ON CONFLICT DO NOTHING
    ), collegamenti_nuovi AS (
      INSERT INTO notizia_atto (notizia_id, atto_id, oggetto)
      SELECT nuove.id, atto.id, citato.oggetto
      FROM nuove
      JOIN dati ON dati.url = nuove.url
      CROSS JOIN LATERAL jsonb_to_recordset(dati.atti_nuovi) AS citato(chiave text, oggetto boolean)
      JOIN (
        SELECT id, identificativo_ufficiale, giurisdizione, non_rilevante FROM atto_normativo
        UNION ALL
        SELECT id, identificativo_ufficiale, giurisdizione, false FROM atti_nuovi
      ) atto ON atto.giurisdizione::text || ':' || chiave_identificativo(atto.identificativo_ufficiale, atto.giurisdizione) = citato.chiave
        AND NOT atto.non_rilevante
      ON CONFLICT DO NOTHING
    )
    UPDATE esecuzione_ricerca
    SET esito = 'completata', terminata_il = now(),
        notizie_create = (SELECT count(*) FROM nuove),
        atti_creati = (SELECT count(*) FROM atti_nuovi)
    WHERE id IN (SELECT id FROM ricerca_bloccata)
    RETURNING notizie_create, atti_creati, (SELECT count(*) FROM stato_aggiornato) AS cambi_di_stato
  `);
  const attiDaBloccare = [...new Set([...cambi.map((c) => c.attoId), ...conferme.map((c) => c.attoId)])];
  // In READ COMMITTED il lock deve essere un'istruzione separata: dopo un'attesa
  // l'istruzione successiva legge anche lo storico appena salvato dall'altro writer.
  const lock = [
    // Le Ricerche che propongono nuovi Atti leggono anche gli Atti appena
    // inseriti da altre Ricerche, per collegare le Notizie alla riga vincente.
    ...(atti.length > 0 ? [db.execute(sql`SELECT pg_advisory_xact_lock(hashtext('esg-agent:atti-nuovi'))`)] : []),
    ...(attiDaBloccare.length > 0 ? [db.execute(sql`
      SELECT id FROM atto_normativo WHERE ${inArray(attoNormativo.id, attiDaBloccare)}
      ORDER BY id FOR NO KEY UPDATE
    `)] : []),
  ];
  const [primoLock, ...altriLock] = lock;
  const risultato = primoLock
    ? (await db.batch([primoLock, ...altriLock, completa]))[lock.length] as Awaited<typeof completa>
    : await completa;
  const [riga] = risultato.rows;
  return riga
    ? {
        notizieCreate: Number(riga.notizie_create),
        attiCreati: Number(riga.atti_creati),
        cambiDiStato: Number(riga.cambi_di_stato),
      }
    : null;
}

// Un'Esecuzione alla volta: il lock consultivo, preso nella stessa
// transazione, mette in fila due avvii contemporanei. In READ COMMITTED ogni
// istruzione legge i dati confermati al suo inizio, quindi l'insert che segue
// il lock vede le Ricerche registrate dall'avvio che lo teneva.
// L'avvio nell'SQL grezzo viaggia come ISO in UTC: le colonne sono timestamp
// senza fuso, come le scrive Drizzle.
async function apriEsecuzione({
  avviataIl,
  daAvviare,
  saltate,
  bloccanteDal,
}: NuovaEsecuzione): Promise<AperturaEsecuzione> {
  const riga = (r: RiferimentoRicerca, esito: string) => ({
    tipo: `per_${r.tipo}`,
    fonte_id: r.tipo === "fonte" ? r.id : null,
    tema_id: r.tipo === "tema" ? r.id : null,
    giurisdizione: r.tipo === "iter" ? r.giurisdizione : null,
    gruppo: r.tipo === "iter" ? r.id : null,
    esito,
  });
  const righe = [...daAvviare.map((r) => riga(r, "in_corso")), ...saltate.map((r) => riga(r, "saltata_per_tetto"))];
  const avviata = avviataIl.toISOString();
  const bloccanti = and(eq(esecuzioneRicerca.esito, "in_corso"), gt(esecuzioneRicerca.avviataIl, bloccanteDal));
  const [, registrate, [bloccante]] = await db.batch([
    db.execute(sql`SELECT pg_advisory_xact_lock(hashtext('esg-agent:avvio-esecuzione'))`),
    db.execute<{ id: number; tipo: string; fonte_id: number | null; tema_id: number | null; giurisdizione: "ue" | "italia" | null; gruppo: number | null; esito: string }>(sql`
      INSERT INTO esecuzione_ricerca (tipo, fonte_id, tema_id, giurisdizione, gruppo, avviata_il, esito, terminata_il)
      SELECT r.tipo, r.fonte_id, r.tema_id, r.giurisdizione, r.gruppo, ${avviata}::timestamp, r.esito,
        CASE WHEN r.esito = 'saltata_per_tetto' THEN ${avviata}::timestamp END
      FROM jsonb_to_recordset(${JSON.stringify(righe)}::jsonb) AS r(
        tipo tipo_ricerca, fonte_id int, tema_id int, giurisdizione giurisdizione, gruppo int, esito esito_ricerca
      )
      WHERE NOT EXISTS (SELECT 1 FROM ${esecuzioneRicerca} WHERE ${bloccanti})
      RETURNING id, tipo, fonte_id, tema_id, giurisdizione, gruppo, esito
    `),
    db.select({ il: max(esecuzioneRicerca.avviataIl).as("il") }).from(esecuzioneRicerca).where(bloccanti),
  ]);
  // Le righe da registrare non sono mai vuote: se non ne è entrata nessuna,
  // un'altra Esecuzione è in corso.
  if (registrate.rows.length === 0) return { esito: "bloccata", inCorsoDal: bloccante?.il ?? bloccanteDal };
  return {
    esito: "aperta",
    ricerche: registrate.rows
      .filter((r) => r.esito === "in_corso")
      .map((r) => ({
        riferimento:
          r.giurisdizione !== null
            ? { tipo: "iter" as const, giurisdizione: r.giurisdizione, id: Number(r.gruppo) }
            : r.fonte_id !== null
              ? { tipo: "fonte" as const, id: Number(r.fonte_id) }
              : { tipo: "tema" as const, id: Number(r.tema_id) },
        ricercaId: Number(r.id),
      })),
  };
}

// I Temi monitorati con l'avvio dell'ultima Ricerca partita davvero (non
// saltata per tetto), come per le Fonti.
async function temiDaControllare(): Promise<TemaDaControllare[]> {
  const ultimaPartita = db
    .select({ temaId: esecuzioneRicerca.temaId, il: max(esecuzioneRicerca.avviataIl).as("ultimaPartitaIl") })
    .from(esecuzioneRicerca)
    .where(and(eq(esecuzioneRicerca.tipo, "per_tema"), ne(esecuzioneRicerca.esito, "saltata_per_tetto")))
    .groupBy(esecuzioneRicerca.temaId)
    .as("ultima_partita");
  const [temi] = await db.batch([
    db
      .select({ id: tema.id, nome: tema.nome, descrizione: tema.descrizione, ultimaPartitaIl: ultimaPartita.il })
      .from(tema)
      .leftJoin(ultimaPartita, eq(ultimaPartita.temaId, tema.id))
      .where(eq(tema.monitorato, true))
      .orderBy(asc(tema.nome), asc(tema.id)),
  ]);
  return temi;
}

// Gli Atti seguiti (ADR 0005): non Non rilevanti, in almeno un Tema monitorato,
// in uno Stato dell'iter aperto, con identificativo ufficiale. Divisi in gruppi
// per Giurisdizione, con l'avvio dell'ultima Ricerca di quel gruppo partita
// davvero (non saltata per tetto).
export async function attiSeguiti(): Promise<AttoSeguito[]> {
  // Gli alias fanno uscire le stesse chiavi anche dai test, che leggono le righe grezze.
  const [atti] = await db.batch([
    db
      .select({
        id: sql<number>`${attoNormativo.id}`.as("id"),
        giurisdizione: sql<AttoSeguito["giurisdizione"]>`${attoNormativo.giurisdizione}`.as("giurisdizione"),
        identificativo: sql<string>`${attoNormativo.identificativoUfficiale}`.as("identificativo"),
        titolo: sql<string>`${attoNormativo.titolo}`.as("titolo"),
        stato: sql<AttoSeguito["stato"]>`${attoNormativo.stato}`.as("stato"),
        ultimaDataStato: sql<string | null>`(SELECT max(s.data)::text FROM stato_storico s WHERE s.atto_id = atto_normativo.id)`.as("ultimaDataStato"),
      })
      .from(attoNormativo)
      .where(
        and(
          eq(attoNormativo.nonRilevante, false),
          inArray(attoNormativo.stato, [...STATI_SEGUITI]),
          isNotNull(attoNormativo.identificativoUfficiale),
          exists(
            db
              .select({ uno: sql`1` })
              .from(attoTema)
              .innerJoin(tema, eq(tema.id, attoTema.temaId))
              .where(and(eq(attoTema.attoId, attoNormativo.id), eq(tema.monitorato, true))),
          ),
        ),
      )
      .orderBy(asc(attoNormativo.id)),
  ]);
  return atti;
}

async function iterDaControllare(): Promise<IterDaControllare[]> {
  const gruppi = gruppiIter(await attiSeguiti());
  if (gruppi.length === 0) return [];
  const [partite] = await db.batch([
    db
      .select({
        giurisdizione: esecuzioneRicerca.giurisdizione,
        gruppo: esecuzioneRicerca.gruppo,
        il: max(esecuzioneRicerca.avviataIl).as("il"),
      })
      .from(esecuzioneRicerca)
      .where(and(eq(esecuzioneRicerca.tipo, "per_iter"), ne(esecuzioneRicerca.esito, "saltata_per_tetto")))
      .groupBy(esecuzioneRicerca.giurisdizione, esecuzioneRicerca.gruppo),
  ]);
  return gruppi.map((g) => ({
    ...g,
    ultimaPartitaIl: partite.find((p) => p.giurisdizione === g.giurisdizione && Number(p.gruppo) === g.numero)?.il ?? null,
  }));
}

export const archivioRicerche: ArchivioEsecuzioni = {
  async ultimaRicercaRiuscitaPerTema(temaId) {
    return (await ultimaRicercaRiuscitaPerTema(temaId))?.avviataIl ?? null;
  },

  fontiDaControllare,
  temiDaControllare,
  iterDaControllare,
  apriEsecuzione,

  async chiudiRicercheScadute(avviatePrima, errore) {
    const righe = await db
      .update(esecuzioneRicerca)
      .set({ esito: "fallita", errore, terminataIl: sql`now()` })
      .where(and(
        eq(esecuzioneRicerca.esito, "in_corso"),
        isNull(esecuzioneRicerca.parallelRunId),
        lt(esecuzioneRicerca.avviataIl, avviatePrima),
      ))
      .returning({ id: esecuzioneRicerca.id });
    return righe.length;
  },

  async ultimaRicercaRiuscita(fonteId) {
    return (await ultimaRicercaRiuscita(fonteId))?.avviataIl ?? null;
  },

  async assegnaRun(ricercaId, runId) {
    await db.update(esecuzioneRicerca).set({ parallelRunId: runId }).where(eq(esecuzioneRicerca.id, ricercaId));
  },

  async ricercaPerRunId(runId) {
    const [riga] = await db
      .select({ id: esecuzioneRicerca.id, esito: esecuzioneRicerca.esito })
      .from(esecuzioneRicerca)
      .where(eq(esecuzioneRicerca.parallelRunId, runId));
    return riga ?? null;
  },

  async attiCatalogo() {
    return db
      .select({
        id: attoNormativo.id,
        titolo: attoNormativo.titolo,
        identificativoUfficiale: attoNormativo.identificativoUfficiale,
        giurisdizione: attoNormativo.giurisdizione,
        nonRilevante: attoNormativo.nonRilevante,
      })
      .from(attoNormativo);
  },

  async statiAtti() {
    return db
      .select({
        attoId: attoNormativo.id,
        stato: attoNormativo.stato,
        ultimaDataStato: sql<string | null>`(SELECT max(s.data) FROM stato_storico s WHERE s.atto_id = ${attoNormativo.id})`,
      })
      .from(attoNormativo);
  },

  async settoriCatalogo() {
    return db
      .select({ id: settore.id, nome: settore.nome, descrizione: settore.descrizione })
      .from(settore)
      .orderBy(asc(settore.nome));
  },

  async ambito() {
    return db
      .select({ nome: tema.nome, descrizione: tema.descrizione })
      .from(tema)
      .where(eq(tema.monitorato, true))
      .orderBy(asc(tema.nome));
  },

  async dominiFonti() {
    return [...new Set((await db.select({ url: fonte.url }).from(fonte)).map((f) => dominio(f.url)))];
  },

  completaRicerca,

  async segnaFallita(id, errore) {
    const righe = await db
      .update(esecuzioneRicerca)
      .set({ esito: "fallita", errore, terminataIl: sql`now()` })
      .where(and(eq(esecuzioneRicerca.id, id), eq(esecuzioneRicerca.esito, "in_corso")))
      .returning({ id: esecuzioneRicerca.id });
    return righe.length > 0;
  },
};
