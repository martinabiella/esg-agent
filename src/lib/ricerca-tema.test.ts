import { test } from "node:test";
import assert from "node:assert/strict";
import { ORA, dipendenze } from "./agente-finto";
import { avviaEsecuzione } from "./esecuzione";
import { ErroreParallel } from "./parallel";
import { elaboraWebhook } from "./ricerca-fonte";
import { statoVerificato } from "./stato-verificato";

function conTemi(nomi: string[]) {
  const ambiente = dipendenze();
  ambiente.archivio.temiConId = nomi.map((nome, i) => ({ id: i + 1, nome, descrizione: "" }));
  ambiente.archivio.ambitoMonitorato = nomi.map((nome) => ({ nome, descrizione: "" }));
  ambiente.archivio.settori = [{ id: 1, nome: "Energia", descrizione: "" }];
  return ambiente;
}

function evento(runId: string) {
  return { type: "task_run.status", timestamp: "2026-11-19T06:05:00Z", data: { run_id: runId, status: "completed" } };
}

const notizia = (modifiche: Record<string, unknown> = {}) => ({
  titolo: "Nuovo regolamento sugli imballaggi",
  url: "https://rivista-esempio.it/imballaggi",
  data: "2026-11-18",
  pubblicata_da: "Rivista Esempio",
  riassunto: "Il Parlamento approva il regolamento.",
  segnala_novita: false,
  atti_citati: [{ identificativo_ufficiale: "32025R0040", titolo: "Regolamento imballaggi", giurisdizione: "ue", oggetto: true }],
  ...modifiche,
});

const candidato = () => ({
  identificativo_ufficiale: "32025R0040",
  titolo: "Regolamento imballaggi",
  giurisdizione: "ue",
  tipo: "regolamento",
  stato: "in_vigore",
  url_testo: "https://eur-lex.europa.eu/eli/reg/2025/40/oj",
  summary: "Regola gli imballaggi.",
  criteri_testo: "Produttori di imballaggi.",
  soglie: [],
  tutti_i_settori: false,
  settori: ["Energia"],
  temi: ["Economia circolare"],
  da_notizia: "https://rivista-esempio.it/imballaggi",
  discrepanze: [],
});

test("avvio: per N Temi partono N Ricerche, una per Tema, senza Ricerca generale", async () => {
  const { archivio, client, deps } = conTemi(["Economia circolare", "Clima", "Rendicontazione"]);

  const esito = await avviaEsecuzione(deps);

  assert.deepEqual(esito, { esito: "avviata", avviataIl: ORA, avviate: 3, fallite: 0, saltate: 0 });
  assert.equal(client.richieste.length, 3);
  assert.deepEqual(
    archivio.ricerche.map((r) => [r.tipo, r.fonteId, r.temaId, r.esito, r.parallelRunId !== null]),
    [1, 2, 3].map((t) => ["per_tema", null, t, "in_corso", true]),
  );
  assert.ok(client.richieste[0].input.includes("«Economia circolare»"));
});

test("avvio: un Tema nuovo entra nella scoperta senza altro", async () => {
  const { archivio, client, deps } = conTemi(["Clima"]);
  archivio.temiConId.push({ id: 2, nome: "Biodiversità", descrizione: "" });

  await avviaEsecuzione(deps);

  assert.equal(client.richieste.length, 2);
  assert.ok(client.richieste[1].input.includes("«Biodiversità»"));
});

test("avvio: nessuna restrizione di dominio, finestra dall'ultima Ricerca riuscita dello stesso Tema", async () => {
  const { archivio, client, deps } = conTemi(["Clima", "Acqua"]);
  archivio.ultimaRiuscitaTema.set(1, new Date("2026-11-12T06:00:00Z"));

  await avviaEsecuzione(deps);

  assert.deepEqual(client.richieste[0].source_policy, { after_date: "2026-11-12" });
  assert.deepEqual(client.richieste[1].source_policy, { after_date: "2026-10-20" });
  assert.deepEqual(client.richieste[0].metadata, { tema_id: 1, tema_nome: "Clima", versione_schema: 4 });
});

test("avvio: se una Ricerca non parte le altre proseguono", async () => {
  const { archivio, client, deps } = conTemi(["Clima", "Acqua"]);
  client.falliscePer.set("Clima", new ErroreParallel(429, "rate"));

  const esito = await avviaEsecuzione(deps);

  assert.deepEqual(esito, { esito: "avviata", avviataIl: ORA, avviate: 1, fallite: 1, saltate: 0 });
  assert.deepEqual(archivio.ricerche.map((r) => [r.temaId, r.esito]), [[1, "fallita"], [2, "in_corso"]]);
});

async function trovato(contenuto: unknown) {
  const ambiente = conTemi(["Economia circolare"]);
  await avviaEsecuzione(ambiente.deps);
  // La Ricerca per il Tema (non ha Fonte): run trun_1.
  ambiente.client.risultati.set("trun_1", { metadata: ambiente.client.richieste[0].metadata, contenuto });
  return ambiente;
}

test("webhook: Notizia da un sito non censito salva il nome del sito come testo libero", async () => {
  const { archivio, deps } = await trovato({ notizie: [notizia()] });

  await elaboraWebhook(evento("trun_1"), deps);

  assert.equal(archivio.notizie[0].pubblicataDa, "Rivista Esempio");
});

test("webhook: senza nome dell'editore, «Pubblicata da» è il dominio della Notizia", async () => {
  const { archivio, deps } = await trovato({ notizie: [notizia({ pubblicata_da: null })] });

  await elaboraWebhook(evento("trun_1"), deps);

  assert.equal(archivio.notizie[0].pubblicataDa, "rivista-esempio.it");
});

test("webhook: un Atto trovato solo da una Ricerca per Tema nasce senza Fonte e con Stato non verificato", async () => {
  const { archivio, deps } = await trovato({ notizie: [notizia()], atti_candidati: [candidato()] });

  const esito = await elaboraWebhook(evento("trun_1"), deps);

  assert.deepEqual(esito, { esito: "completata", notizieCreate: 1, notizieScartate: 0, attiCreati: 1, cambiDiStato: 0 });
  const [atto] = archivio.attiCreati;
  assert.equal(atto.fonteId, null);
  assert.equal(atto.stato, "in_vigore");
  assert.equal(statoVerificato(archivio.statoConfermatoIl.get(atto.id) ?? null), false);
});

test("webhook: nessuna Fonte viene creata", async () => {
  const { archivio, deps } = await trovato({ notizie: [notizia()], atti_candidati: [candidato()] });

  await elaboraWebhook(evento("trun_1"), deps);

  assert.deepEqual(archivio.fonti, []);
});

test("webhook: nessun duplicato rispetto ad Atti e Notizie già presenti", async () => {
  const { archivio, deps } = await trovato({ notizie: [notizia()], atti_candidati: [candidato()] });
  archivio.atti = [
    { id: 1, titolo: "Regolamento imballaggi", identificativoUfficiale: "32025R0040", giurisdizione: "ue", nonRilevante: false },
  ];
  archivio.stati = [{ attoId: 1, stato: "in_vigore", ultimaDataStato: null }];
  archivio.notizie = [
    { id: 1, titolo: "x", pubblicataDa: "y", data: null, url: "https://rivista-esempio.it/imballaggi", riassunto: "", segnalaNovita: false, atti: [], collegamenti: [] },
  ];

  const esito = await elaboraWebhook(evento("trun_1"), deps);

  assert.deepEqual(esito, { esito: "completata", notizieCreate: 0, notizieScartate: 0, attiCreati: 0, cambiDiStato: 0 });
  assert.equal(archivio.notizie.length, 1);
  assert.equal(archivio.attiCreati.length, 0);
});

test("webhook: una Ricerca per Tema non cambia mai lo Stato di un Atto esistente, nemmeno se l'output lo chiede", async () => {
  const { archivio, deps } = await trovato({
    notizie: [notizia()],
    cambi_di_stato: [{ identificativo_ufficiale: "32025R0040", stato: "modificato", data: "2026-11-10" }],
  });
  archivio.atti = [
    { id: 1, titolo: "Regolamento imballaggi", identificativoUfficiale: "32025R0040", giurisdizione: "ue", nonRilevante: false },
  ];
  archivio.stati = [{ attoId: 1, stato: "in_vigore", ultimaDataStato: "2025-01-01" }];

  const esito = await elaboraWebhook(evento("trun_1"), deps);

  assert.equal(esito.esito === "completata" && esito.cambiDiStato, 0);
  assert.deepEqual(archivio.stati, [{ attoId: 1, stato: "in_vigore", ultimaDataStato: "2025-01-01" }]);
  assert.equal(archivio.statoConfermatoIl.has(1), false);
});

test("webhook: una Ricerca per Tema che ripete lo Stato dell'Atto non lo conferma", async () => {
  const { archivio, deps } = await trovato({
    notizie: [notizia()],
    cambi_di_stato: [{ identificativo_ufficiale: "32025R0040", stato: "in_vigore", data: "2026-11-10" }],
  });
  archivio.atti = [
    { id: 1, titolo: "Regolamento imballaggi", identificativoUfficiale: "32025R0040", giurisdizione: "ue", nonRilevante: false },
  ];
  archivio.stati = [{ attoId: 1, stato: "in_vigore", ultimaDataStato: null }];

  await elaboraWebhook(evento("trun_1"), deps);

  assert.equal(archivio.statoConfermatoIl.has(1), false);
});

test("webhook: una Ricerca per Fonte ufficiale che conferma lo Stato imposta la data di conferma", async () => {
  const { archivio, client, deps } = await trovato({ notizie: [notizia()], atti_candidati: [candidato()] });
  await elaboraWebhook(evento("trun_1"), deps);
  const [atto] = archivio.attiCreati;
  archivio.stati = [{ attoId: atto.id, stato: "in_vigore", ultimaDataStato: null }];

  // Una Ricerca per Fonte ufficiale, avviata a mano nel log finto.
  archivio.ricerche.push({
    id: 99, tipo: "per_fonte", temaId: null, fonteId: 1, avviataIl: ORA, parallelRunId: "trun_fonte", esito: "in_corso", errore: null, notizieCreate: 0, attiCreati: 0,
  });
  client.risultati.set("trun_fonte", {
    metadata: { fonte_id: 1, fonte_nome: "EUR-Lex", fonte_tipo: "ufficiale", versione_schema: 4 },
    contenuto: {
      notizie: [notizia({ url: "https://eur-lex.europa.eu/b", atti_citati: [] })],
      cambi_di_stato: [{ identificativo_ufficiale: "32025R0040", stato: "in_vigore", data: "2026-11-15" }],
    },
  });

  const esito = await elaboraWebhook(evento("trun_fonte"), deps);

  assert.equal(esito.esito === "completata" && esito.cambiDiStato, 0);
  assert.deepEqual(archivio.statoConfermatoIl.get(atto.id), ORA);
  assert.equal(statoVerificato(archivio.statoConfermatoIl.get(atto.id) ?? null), true);
  assert.deepEqual(archivio.storico, []);
});

test("statoVerificato: vero solo con la data di conferma", () => {
  assert.equal(statoVerificato(null), false);
  assert.equal(statoVerificato(ORA), true);
});

// ---- Ambito: i Temi monitorati delimitano cosa si cerca ----

test("ambito: la Ricerca per Fonte cerca solo dentro i Temi monitorati", async () => {
  const { archivio, client, deps } = dipendenze();
  archivio.fonti = [{ id: 1, nome: "EUR-Lex", url: "https://eur-lex.europa.eu/", tipo: "ufficiale", ultimaPartitaIl: null }];
  archivio.ambitoMonitorato = [{ nome: "Pesca sostenibile", descrizione: "" }];

  await avviaEsecuzione(deps);

  assert.match(client.richieste[0].input, /Ambito: .*\n- Pesca sostenibile\nIgnora tutto il resto/);
});

test("ambito: senza Temi monitorati la Ricerca per Fonte non ha filtro", async () => {
  const { archivio, client, deps } = dipendenze();
  archivio.fonti = [{ id: 1, nome: "EUR-Lex", url: "https://eur-lex.europa.eu/", tipo: "ufficiale", ultimaPartitaIl: null }];

  await avviaEsecuzione(deps);

  assert.equal(client.richieste[0].input.includes("Ambito:"), false);
});

test("ambito: la Ricerca per Tema cerca solo il suo Tema, con la sua descrizione", async () => {
  const { archivio, client, deps } = conTemi(["Pesca sostenibile"]);
  archivio.temiConId[0].descrizione = "Comprende le quote di pesca. Esclude l'acquacoltura.";
  archivio.ambitoMonitorato = [{ nome: "Pesca sostenibile", descrizione: "Comprende le quote di pesca. Esclude l'acquacoltura." }];

  await avviaEsecuzione(deps);

  const [perTema] = client.richieste;
  assert.ok(perTema.input.includes("sul tema «Pesca sostenibile» (Comprende le quote di pesca. Esclude l'acquacoltura.)"));
  assert.equal(perTema.input.includes("Ambito:"), false);
});

test("ambito: la Ricerca per Fonte non limita i cambi di Stato agli Atti dei Temi monitorati", async () => {
  const { archivio, client, deps } = dipendenze();
  archivio.fonti = [{ id: 1, nome: "EUR-Lex", url: "https://eur-lex.europa.eu/", tipo: "ufficiale", ultimaPartitaIl: null }];
  archivio.ambitoMonitorato = [{ nome: "Pesca sostenibile", descrizione: "" }];

  await avviaEsecuzione(deps);

  assert.match(client.richieste[0].input, /Il limite non vale per cambi_di_stato/);
});

test("fonte ufficiale: il prompt chiede lo Stato attuale in atti_candidati, quella editoriale no", async () => {
  const { archivio, client, deps } = dipendenze();
  archivio.fonti = [
    { id: 1, nome: "EUR-Lex", url: "https://eur-lex.europa.eu/", tipo: "ufficiale", ultimaPartitaIl: null },
    { id: 2, nome: "Rivista", url: "https://rivista-esempio.it/", tipo: "editoriale", ultimaPartitaIl: null },
  ];

  await avviaEsecuzione(deps);

  assert.match(client.richieste[0].input, /quello attuale dell'atto secondo questa fonte/);
  assert.match(client.richieste[0].input, /anche per gli atti soltanto citati, quando la fonte ne attesta lo stato/);
  assert.equal(client.richieste[1].input.includes("quello attuale dell'atto secondo questa fonte"), false);
});

async function fonteUfficiale(contenuto: unknown) {
  const ambiente = await trovato({ notizie: [] });
  ambiente.archivio.atti = [
    { id: 1, titolo: "Regolamento imballaggi", identificativoUfficiale: "32025R0040", giurisdizione: "ue", nonRilevante: false },
  ];
  ambiente.archivio.stati = [{ attoId: 1, stato: "in_vigore", ultimaDataStato: "2025-01-01" }];
  ambiente.archivio.ricerche.push({
    id: 99, tipo: "per_fonte", temaId: null, fonteId: 1, avviataIl: ORA, parallelRunId: "trun_fonte", esito: "in_corso", errore: null, notizieCreate: 0, attiCreati: 0,
  });
  ambiente.client.risultati.set("trun_fonte", {
    metadata: { fonte_id: 1, fonte_nome: "EUR-Lex", fonte_tipo: "ufficiale", versione_schema: 4 },
    contenuto,
  });
  return ambiente;
}

test("webhook: una Fonte ufficiale che attesta lo Stato attuale in atti_candidati conferma l'Atto, senza cambi di Stato", async () => {
  const { archivio, deps } = await fonteUfficiale({ notizie: [], atti_candidati: [candidato()] });

  const esito = await elaboraWebhook(evento("trun_fonte"), deps);

  assert.equal(esito.esito === "completata" && esito.cambiDiStato, 0);
  assert.deepEqual(archivio.statoConfermatoIl.get(1), ORA);
});

test("webhook: un candidato con uno Stato diverso dall'attuale non conferma l'Atto", async () => {
  const { archivio, deps } = await fonteUfficiale({ notizie: [], atti_candidati: [{ ...candidato(), stato: "modificato" }] });

  await elaboraWebhook(evento("trun_fonte"), deps);

  assert.equal(archivio.statoConfermatoIl.has(1), false);
});

test("webhook: una Ricerca per Tema non conferma lo Stato nemmeno con un candidato uguale all'attuale", async () => {
  const { archivio, deps } = await trovato({ notizie: [], atti_candidati: [candidato()] });
  archivio.atti = [
    { id: 1, titolo: "Regolamento imballaggi", identificativoUfficiale: "32025R0040", giurisdizione: "ue", nonRilevante: false },
  ];
  archivio.stati = [{ attoId: 1, stato: "in_vigore", ultimaDataStato: "2025-01-01" }];

  await elaboraWebhook(evento("trun_1"), deps);

  assert.equal(archivio.statoConfermatoIl.has(1), false);
});

// ---- Le Ricerche per Tema non riportano le Fonti censite ----

test("avvio: la Ricerca per Tema dichiara nel prompt i siti delle Fonti censite", async () => {
  const { archivio, client, deps } = conTemi(["Clima"]);
  archivio.fonti = [{ id: 1, nome: "EUR-Lex", url: "https://www.eur-lex.europa.eu/it/", tipo: "ufficiale", ultimaPartitaIl: null }];

  await avviaEsecuzione(deps);

  const perTema = client.richieste.find((r) => r.metadata.tema_id === 1);
  assert.ok(perTema?.input.includes("tranne i siti già monitorati a parte (eur-lex.europa.eu)"));
});

test("webhook: una Notizia di una Fonte censita trovata da una Ricerca per Tema si scarta", async () => {
  const { archivio, deps } = await trovato({
    notizie: [
      notizia({ url: "https://eur-lex.europa.eu/inedito", atti_citati: [] }),
      notizia({ url: "https://rivista-esempio.it/altra", atti_citati: [] }),
    ],
  });
  archivio.fonti = [{ id: 1, nome: "EUR-Lex", url: "https://eur-lex.europa.eu/", tipo: "ufficiale", ultimaPartitaIl: null }];

  const esito = await elaboraWebhook(evento("trun_1"), deps);

  assert.equal(esito.esito === "completata" && esito.notizieCreate, 1);
  assert.equal(esito.esito === "completata" && esito.notizieScartate, 1);
  assert.deepEqual(archivio.notizie.map((n) => n.url), ["https://rivista-esempio.it/altra"]);
});

test("avvio: il prompt chiede per ogni atto citato se è l'oggetto e candidati solo tra gli oggetti", async () => {
  const { archivio, client, deps } = conTemi(["Clima"]);
  archivio.fonti = [{ id: 1, nome: "EUR-Lex", url: "https://eur-lex.europa.eu/", tipo: "ufficiale", ultimaPartitaIl: null }];

  await avviaEsecuzione(deps);

  for (const { input } of client.richieste) {
    assert.match(input, /indica in oggetto se l'articolo parla di quell'atto/);
    assert.match(input, /mai quelli soltanto citati come contesto/);
  }
});
