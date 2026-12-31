import { test } from "node:test";
import assert from "node:assert/strict";
import { ORA, dipendenze } from "./agente-finto";
import { avviaEsecuzione, esitoEsecuzione, scegliRicerche, candidataFonte, candidataIter, candidataTema } from "./esecuzione";
import { DOMINI_ITER, GRUPPO_MAX, type AttoSeguito, gruppiIter, istruzioniIter } from "./ricerca-iter";
import { elaboraWebhook } from "./ricerca-fonte";
import type { AttoCatalogo } from "./atto-citato";

const atto = (id: number, modifiche: Partial<AttoSeguito> = {}): AttoSeguito => ({
  id,
  giurisdizione: "ue",
  identificativo: `COM(2025) ${id}`,
  titolo: `Atto ${id}`,
  stato: "proposta",
  ultimaDataStato: "2026-01-10",
  ...modifiche,
});

test("gruppiIter: un gruppo per Giurisdizione, in ordine di id, senza gruppi vuoti", () => {
  const gruppi = gruppiIter([atto(3), atto(1, { giurisdizione: "italia" }), atto(2)]);
  assert.deepEqual(gruppi.map((g) => [g.giurisdizione, g.numero, g.atti.map((a) => a.id)]), [
    ["italia", 1, [1]],
    ["ue", 1, [2, 3]],
  ]);
  assert.deepEqual(gruppiIter([]), []);
});

test("gruppiIter: oltre la soglia l'elenco si divide in più gruppi numerati", () => {
  const atti = Array.from({ length: GRUPPO_MAX + 1 }, (_, i) => atto(i + 1));
  const gruppi = gruppiIter(atti);
  assert.deepEqual(gruppi.map((g) => [g.numero, g.atti.length]), [[1, GRUPPO_MAX], [2, 1]]);
});

test("gruppiIter: gli Atti senza identificativo ufficiale sono esclusi", () => {
  assert.deepEqual(gruppiIter([atto(1, { identificativo: "  " })]), []);
});

test("istruzioniIter: elenca gli Atti con Stato e data, i soli siti ufficiali, niente Notizie", () => {
  const testo = istruzioniIter(gruppiIter([atto(1), atto(2, { ultimaDataStato: null, stato: "approvato" })])[0]);
  assert.ok(testo.includes("- COM(2025) 1: Atto 1. Stato attuale: proposta, dal 2026-01-10."));
  assert.ok(testo.includes("Stato attuale: approvato, senza data registrata."));
  for (const d of DOMINI_ITER.ue) assert.ok(testo.includes(d));
  assert.ok(!testo.includes("camera.it"));
  assert.ok(testo.includes("Lascia vuoto notizie"));
});

test("scegliRicerche: con tetto 4, l'iter passa prima di Fonti e Temi", () => {
  const iter = (numero: number) => candidataIter({ giurisdizione: "ue", numero, atti: [], ultimaPartitaIl: null });
  const fonte = candidataFonte({ id: 1, nome: "F", url: "https://x.it", tipo: "ufficiale", ultimaPartitaIl: null });
  const editoriale = candidataFonte({ id: 2, nome: "E", url: "https://y.it", tipo: "editoriale", ultimaPartitaIl: null });
  const tema = candidataTema({ id: 1, nome: "T", descrizione: "", ultimaPartitaIl: null });
  const { daAvviare, saltate } = scegliRicerche([tema, editoriale, fonte, iter(1), iter(2)], 4);
  assert.deepEqual(daAvviare.map((r) => r.riferimento.tipo), ["iter", "iter", "fonte", "fonte"]);
  assert.deepEqual(saltate.map((r) => r.riferimento.tipo), ["tema"]);
});

const CATALOGO: AttoCatalogo[] = [
  { id: 1, titolo: "Atto 1", identificativoUfficiale: "COM(2025) 1", giurisdizione: "ue", nonRilevante: false },
  { id: 2, titolo: "Atto 2", identificativoUfficiale: "COM(2025) 2", giurisdizione: "ue", nonRilevante: false },
];

function conIter() {
  const ambiente = dipendenze();
  ambiente.archivio.attiSeguiti = [atto(1), atto(2)];
  ambiente.archivio.atti = CATALOGO;
  ambiente.archivio.stati = [
    { attoId: 1, stato: "proposta", ultimaDataStato: "2026-01-10" },
    { attoId: 2, stato: "proposta", ultimaDataStato: "2026-01-10" },
  ];
  return ambiente;
}

const evento = { type: "task_run.status", data: { run_id: "trun_1", status: "completed" } };

test("avvio: solo Atti seguiti, parte una Ricerca di iter per la Giurisdizione, senza Fonti né Temi", async () => {
  const { archivio, client, deps } = conIter();

  const esito = await avviaEsecuzione(deps);

  assert.deepEqual(esito, { esito: "avviata", avviataIl: ORA, avviate: 1, fallite: 0, saltate: 0 });
  assert.deepEqual(
    archivio.ricerche.map((r) => [r.tipo, r.fonteId, r.temaId, r.giurisdizione, r.gruppo, r.esito]),
    [["per_iter", null, null, "ue", 1, "in_corso"]],
  );
  const richiesta = client.richieste[0];
  assert.deepEqual(richiesta.source_policy, { include_domains: [...DOMINI_ITER.ue] });
  assert.deepEqual(richiesta.metadata, { iter_giurisdizione: "ue", iter_gruppo: 1, iter_atti: "1,2", fonte_tipo: "ufficiale", versione_schema: 4 });
});

test("avvio: nessun Atto seguito, nessuna Fonte né Tema: niente da cercare", async () => {
  const { deps } = dipendenze();
  assert.deepEqual(await avviaEsecuzione(deps), { esito: "nessuna_fonte" });
});

test("avvio: senza Atti seguiti per una Giurisdizione non parte la sua Ricerca", async () => {
  const { archivio, deps } = conIter();
  archivio.attiSeguiti = [atto(1, { giurisdizione: "italia" })];
  await avviaEsecuzione(deps);
  assert.deepEqual(archivio.ricerche.map((r) => r.giurisdizione), ["italia"]);
});

test("avvio: con tetto 1, l'iter parte e la Fonte è saltata", async () => {
  const { archivio, deps } = conIter();
  deps.tetto = 1;
  archivio.fonti = [{ id: 1, nome: "EUR-Lex", url: "https://eur-lex.europa.eu/", tipo: "ufficiale", ultimaPartitaIl: null }];
  const esito = await avviaEsecuzione(deps);
  assert.deepEqual(esito, { esito: "avviata", avviataIl: ORA, avviate: 1, fallite: 0, saltate: 1 });
  assert.deepEqual(archivio.ricerche.map((r) => [r.tipo, r.esito]), [["per_iter", "in_corso"], ["per_fonte", "saltata_per_tetto"]]);
});

test("webhook: applica il cambio di Stato e conferma l'altro Atto; Notizie e Atti nuovi dell'output si ignorano", async () => {
  const { archivio, client, deps } = conIter();
  await avviaEsecuzione(deps);
  client.risultati.set("trun_1", {
    metadata: { iter_giurisdizione: "ue", iter_gruppo: 1, iter_atti: "1,2", fonte_tipo: "ufficiale", versione_schema: 4 },
    contenuto: {
      notizie: [
        {
          titolo: "Notizia", url: "https://eur-lex.europa.eu/n", data: "2026-11-18", pubblicata_da: null,
          riassunto: "x", segnala_novita: true, atti_citati: [],
        },
      ],
      atti_candidati: [
        {
          identificativo_ufficiale: "COM(2025) 2", titolo: "Atto 2", giurisdizione: "ue", tipo: "direttiva", stato: "proposta",
          url_testo: null, summary: "x", criteri_testo: "", soglie: [], tutti_i_settori: false, settori: [], temi: [],
          da_notizia: null, discrepanze: [],
        },
        {
          identificativo_ufficiale: "COM(2025) 99", titolo: "Atto nuovo", giurisdizione: "ue", tipo: "direttiva", stato: "proposta",
          url_testo: null, summary: "x", criteri_testo: "", soglie: [], tutti_i_settori: true, settori: [], temi: [],
          da_notizia: null, discrepanze: [],
        },
      ],
      cambi_di_stato: [{ identificativo_ufficiale: "COM(2025) 1", stato: "in_discussione", data: "2026-11-10" }],
    },
  });

  const esito = await elaboraWebhook(evento, deps);

  assert.deepEqual(esito, { esito: "completata", notizieCreate: 0, notizieScartate: 0, attiCreati: 0, cambiDiStato: 1 });
  assert.deepEqual(archivio.storico, [{ attoId: 1, stato: "in_discussione", data: "2026-11-10" }]);
  assert.deepEqual(archivio.statoConfermatoIl.get(1), ORA);
  assert.deepEqual(archivio.statoConfermatoIl.get(2), ORA);
  assert.equal(archivio.notizie.length, 0);
  assert.equal(archivio.atti.length, 2);
});

test("esitoEsecuzione: un'Esecuzione con iter, Fonti e Temi nomina tutti i generi", () => {
  const r = (tipo: "per_fonte" | "per_tema" | "per_iter") => ({ tipo, fonte: null, esito: "completata" as const, notizieCreate: 0, attiCreati: 0 });
  const { descrizione } = esitoEsecuzione({ avviataIl: ORA, ricerche: [r("per_iter"), r("per_fonte"), r("per_tema")] }, ORA);
  assert.ok(descrizione.startsWith("1 Fonte controllata, 1 Ricerca per Tema e 1 Ricerca di iter, "), descrizione);
});

test("webhook: cambi e conferme di Atti fuori dall'elenco inviato si ignorano; Notizie malformate non fanno fallire la Ricerca", async () => {
  const { archivio, client, deps } = conIter();
  archivio.atti = [...CATALOGO, { id: 3, titolo: "Atto 3", identificativoUfficiale: "COM(2025) 3", giurisdizione: "ue", nonRilevante: false }];
  archivio.stati.push({ attoId: 3, stato: "proposta", ultimaDataStato: "2026-01-10" });
  await avviaEsecuzione(deps);
  client.risultati.set("trun_1", {
    metadata: { iter_giurisdizione: "ue", iter_gruppo: 1, iter_atti: "1,2", fonte_tipo: "ufficiale", versione_schema: 4 },
    contenuto: {
      notizie: [{ titolo: "rotta" }],
      atti_candidati: [],
      cambi_di_stato: [{ identificativo_ufficiale: "COM(2025) 3", stato: "approvato", data: "2026-11-10" }],
    },
  });

  const esito = await elaboraWebhook(evento, deps);

  assert.equal(esito.esito, "completata");
  assert.deepEqual(archivio.storico, []);
});
