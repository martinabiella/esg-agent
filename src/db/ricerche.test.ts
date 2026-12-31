import assert from "node:assert/strict";
import test from "node:test";
import { postgresDiProva } from "./test/postgres";

const AVVIO = new Date("2026-11-19T06:00:00Z");
// Le righe grezze di PGlite (timestamp senza fuso) sono Date in ora locale;
// il driver di produzione le legge come UTC. Qui si confronta in ora locale.
const comeLetta = (iso: string) => new Date(iso.replace("Z", ""));

const DUE_ORE_PRIMA = new Date(AVVIO.getTime() - 2 * 60 * 60 * 1000);

test("apriEsecuzione: registra Ricerche per Fonte e per Tema, quelle oltre il tetto saltate", async (t) => {
  const postgres = await postgresDiProva(t);
  const { archivioRicerche } = await import("./ricerche");
  await postgres.exec(`
    INSERT INTO fonte (id, nome, url, tipo) VALUES (1, 'EUR-Lex', 'https://eur-lex.europa.eu/', 'ufficiale');
    INSERT INTO tema (id, nome) VALUES (1, 'Clima'), (2, 'Acqua');
  `);

  const apertura = await archivioRicerche.apriEsecuzione({
    avviataIl: AVVIO,
    daAvviare: [{ tipo: "fonte", id: 1 }, { tipo: "tema", id: 1 }],
    saltate: [{ tipo: "tema", id: 2 }],
    bloccanteDal: DUE_ORE_PRIMA,
  });

  assert.equal(apertura.esito, "aperta");
  if (apertura.esito !== "aperta") return;
  assert.deepEqual(apertura.ricerche.map((r) => r.riferimento), [{ tipo: "fonte", id: 1 }, { tipo: "tema", id: 1 }]);
  const { rows } = await postgres.query(
    `SELECT tipo, fonte_id, tema_id, esito, avviata_il, terminata_il FROM esecuzione_ricerca ORDER BY id`,
  );
  assert.deepEqual(
    rows.map((r) => { const x = r as Record<string, unknown>; return [x.tipo, x.fonte_id, x.tema_id, x.esito, x.terminata_il === null]; }),
    [
      ["per_fonte", 1, null, "in_corso", true],
      ["per_tema", null, 1, "in_corso", true],
      ["per_tema", null, 2, "saltata_per_tetto", false],
    ],
  );
  assert.equal(new Set(rows.map((r) => String((r as Record<string, unknown>).avviata_il))).size, 1);
});

test("apriEsecuzione: una Ricerca per Tema in corso da meno di due ore blocca un nuovo avvio senza registrare nulla", async (t) => {
  const postgres = await postgresDiProva(t);
  const { archivioRicerche } = await import("./ricerche");
  await postgres.exec(`INSERT INTO tema (id, nome) VALUES (1, 'Clima')`);
  const primoAvvio = new Date(AVVIO.getTime() - 60 * 60 * 1000);
  await archivioRicerche.apriEsecuzione({
    avviataIl: primoAvvio,
    daAvviare: [{ tipo: "tema", id: 1 }],
    saltate: [],
    bloccanteDal: new Date(primoAvvio.getTime() - 2 * 60 * 60 * 1000),
  });

  const apertura = await archivioRicerche.apriEsecuzione({
    avviataIl: AVVIO,
    daAvviare: [{ tipo: "tema", id: 1 }],
    saltate: [],
    bloccanteDal: DUE_ORE_PRIMA,
  });

  assert.deepEqual(apertura, { esito: "bloccata", inCorsoDal: comeLetta(primoAvvio.toISOString()) });
  assert.equal((await postgres.query(`SELECT 1 FROM esecuzione_ricerca`)).rows.length, 1);
});

test("temiDaControllare: solo i Temi monitorati, con l'ultima Ricerca partita (non saltata)", async (t) => {
  const postgres = await postgresDiProva(t);
  const { archivioRicerche } = await import("./ricerche");
  await postgres.exec(`
    INSERT INTO tema (id, nome, monitorato) VALUES (1, 'Clima', true), (2, 'Acqua', true), (3, 'Rumore', false);
    INSERT INTO esecuzione_ricerca (tipo, tema_id, avviata_il, esito) VALUES
      ('per_tema', 1, '2026-11-05 06:00', 'completata'),
      ('per_tema', 1, '2026-11-12 06:00', 'fallita'),
      ('per_tema', 1, '2026-11-19 06:00', 'saltata_per_tetto'),
      ('per_tema', NULL, '2026-11-12 06:00', 'completata'),
      ('per_tema', NULL, '2026-11-19 06:00', 'saltata_per_tetto'),
      ('per_tema', 3, '2026-11-12 06:00', 'completata');
  `);

  const temi = await archivioRicerche.temiDaControllare();

  assert.deepEqual(
    temi.map((x) => [x.id, x.nome, x.ultimaPartitaIl?.getTime() ?? null]),
    [[2, "Acqua", null], [1, "Clima", comeLetta("2026-11-12T06:00:00Z").getTime()]],
  );
});

test("completaRicerca: la conferma vale solo se lo Stato nel database è ancora quello attestato", async (t) => {
  const postgres = await postgresDiProva(t);
  const { archivioRicerche } = await import("./ricerche");
  await postgres.exec(`
    INSERT INTO fonte (id, nome, url, tipo) VALUES (1, 'EUR-Lex', 'https://eur-lex.europa.eu/', 'ufficiale');
    INSERT INTO atto_normativo (id, titolo, giurisdizione, tipo, stato, provenienza_contenuti, criteri_confermati, tutti_i_settori)
    VALUES (1, 'Regolamento', 'ue', 'regolamento', 'modificato', 'agente', false, true);
  `);
  const apertura = await archivioRicerche.apriEsecuzione({
    avviataIl: AVVIO,
    daAvviare: [{ tipo: "fonte", id: 1 }],
    saltate: [],
    bloccanteDal: DUE_ORE_PRIMA,
  });
  assert.equal(apertura.esito, "aperta");
  if (apertura.esito !== "aperta") return;
  const confermatoIl = async () =>
    ((await postgres.query(`SELECT stato_confermato_il FROM atto_normativo WHERE id = 1`)).rows[0] as Record<string, unknown>).stato_confermato_il;

  // Lo Stato attestato era «in_vigore», ma tra lettura e scrittura è cambiato.
  await archivioRicerche.completaRicerca(apertura.ricerche[0].ricercaId, [], [], [], [{ attoId: 1, stato: "in_vigore" }]);

  assert.equal(await confermatoIl(), null);
});

test("completaRicerca: un Atto nuovo si collega solo ai Temi esistenti, senza crearne", async (t) => {
  const postgres = await postgresDiProva(t);
  const { archivioRicerche } = await import("./ricerche");
  await postgres.exec(`
    INSERT INTO fonte (id, nome, url, tipo) VALUES (1, 'EUR-Lex', 'https://eur-lex.europa.eu/', 'ufficiale');
    INSERT INTO tema (id, nome, descrizione) VALUES (1, 'Clima ed energia', 'Comprende l''ETS.');
  `);
  const apertura = await archivioRicerche.apriEsecuzione({
    avviataIl: AVVIO,
    daAvviare: [{ tipo: "fonte", id: 1 }],
    saltate: [],
    bloccanteDal: DUE_ORE_PRIMA,
  });
  assert.equal(apertura.esito, "aperta");
  if (apertura.esito !== "aperta") return;

  await archivioRicerche.completaRicerca(
    apertura.ricerche[0].ricercaId,
    [],
    [
      {
        identificativoUfficiale: "32023L0959",
        titolo: "Direttiva ETS",
        giurisdizione: "ue",
        tipo: "direttiva",
        stato: "in_vigore",
        summary: "",
        urlTesto: null,
        criteriTesto: "",
        criteriSoglie: null,
        tuttiISettori: true,
        settori: [],
        temi: ["clima ed energia", "Cibersicurezza"],
      },
    ],
    [],
    [],
  );

  const { rows } = await postgres.query(`SELECT t.nome FROM tema t LEFT JOIN atto_tema at ON at.tema_id = t.id ORDER BY t.id`);
  assert.deepEqual(rows, [{ nome: "Clima ed energia" }]);
  assert.equal((await postgres.query(`SELECT * FROM atto_tema`)).rows.length, 1);
});

test("completaRicerca: ogni collegamento Notizia-Atto ricorda se l'Atto è l'oggetto della Notizia", async (t) => {
  const postgres = await postgresDiProva(t);
  const { archivioRicerche } = await import("./ricerche");
  await postgres.exec(`
    INSERT INTO fonte (id, nome, url, tipo) VALUES (1, 'EUR-Lex', 'https://eur-lex.europa.eu/', 'ufficiale');
    INSERT INTO atto_normativo (id, titolo, identificativo_ufficiale, giurisdizione, tipo, stato, provenienza_contenuti, criteri_confermati, tutti_i_settori)
    VALUES (101, 'Direttiva contabile', '32013L0034', 'ue', 'direttiva', 'in_vigore', 'persona', true, true),
           (102, 'Direttiva CSRD', '32022L2464', 'ue', 'direttiva', 'in_vigore', 'persona', true, true);
  `);
  const apertura = await archivioRicerche.apriEsecuzione({
    avviataIl: AVVIO,
    daAvviare: [{ tipo: "fonte", id: 1 }],
    saltate: [],
    bloccanteDal: DUE_ORE_PRIMA,
  });
  assert.equal(apertura.esito, "aperta");
  if (apertura.esito !== "aperta") return;
  const notizia = { titolo: "Omnibus", pubblicataDa: "EUR-Lex", data: null, riassunto: "", segnalaNovita: true };

  await archivioRicerche.completaRicerca(
    apertura.ricerche[0].ricercaId,
    [
      {
        ...notizia,
        url: "https://eur-lex.europa.eu/omnibus",
        atti: [{ attoId: 101, oggetto: false }, { attoId: 102, oggetto: null }],
        attiNuovi: [{ chiave: "ue:32024L1760", oggetto: true }],
      },
    ],
    [
      {
        identificativoUfficiale: "32024L1760",
        titolo: "Direttiva CSDDD",
        giurisdizione: "ue",
        tipo: "direttiva",
        stato: "in_vigore",
        summary: "",
        urlTesto: null,
        criteriTesto: "",
        criteriSoglie: null,
        tuttiISettori: true,
        settori: [],
        temi: [],
      },
    ],
    [],
    [],
  );

  const { rows } = await postgres.query(`
    SELECT a.identificativo_ufficiale, na.oggetto FROM notizia_atto na
    JOIN atto_normativo a ON a.id = na.atto_id ORDER BY a.identificativo_ufficiale
  `);
  assert.deepEqual(rows, [
    { identificativo_ufficiale: "32013L0034", oggetto: false },
    { identificativo_ufficiale: "32022L2464", oggetto: null },
    { identificativo_ufficiale: "32024L1760", oggetto: true },
  ]);
});

test("ultimaEsecuzione: con soloFonti un'Esecuzione di soli Temi non prende il posto dell'ultima con Fonti", async (t) => {
  const postgres = await postgresDiProva(t);
  const { ultimaEsecuzione } = await import("./ricerche");
  await postgres.exec(`
    INSERT INTO fonte (id, nome, url, tipo) VALUES (1, 'EUR-Lex', 'https://eur-lex.europa.eu/', 'ufficiale');
    INSERT INTO tema (id, nome) VALUES (1, 'Clima');
    INSERT INTO esecuzione_ricerca (tipo, fonte_id, tema_id, avviata_il, esito) VALUES
      ('per_fonte', 1, NULL, '2026-11-12 06:00', 'completata'),
      ('per_tema', NULL, 1, '2026-11-19 06:00', 'completata');
  `);

  const globale = await ultimaEsecuzione();
  const fonti = await ultimaEsecuzione({ soloFonti: true });

  assert.deepEqual(globale?.ricerche.map((r) => r.tipo), ["per_tema"]);
  assert.deepEqual(fonti?.ricerche.map((r) => r.tipo), ["per_fonte"]);
});

test("iterDaControllare: solo Atti non Non rilevanti, in un Tema monitorato, in uno Stato aperto, con identificativo", async (t) => {
  const postgres = await postgresDiProva(t);
  const { archivioRicerche } = await import("./ricerche");
  await postgres.exec(`
    INSERT INTO tema (id, nome, monitorato) VALUES (1, 'Clima', true), (2, 'Rumore', false);
    INSERT INTO atto_normativo (id, titolo, identificativo_ufficiale, giurisdizione, tipo, stato, non_rilevante) VALUES
      (1, 'Seguito UE', 'COM(2025) 1', 'ue', 'direttiva', 'proposta', false),
      (2, 'Seguito IT', 'DDL 10', 'italia', 'disegno_di_legge', 'approvato', false),
      (3, 'Non rilevante', 'COM(2025) 3', 'ue', 'direttiva', 'proposta', true),
      (4, 'Tema non monitorato', 'COM(2025) 4', 'ue', 'direttiva', 'proposta', false),
      (5, 'In vigore', 'COM(2025) 5', 'ue', 'direttiva', 'in_vigore', false),
      (6, 'Senza identificativo', NULL, 'ue', 'direttiva', 'proposta', false);
    INSERT INTO atto_tema (atto_id, tema_id) VALUES (1, 1), (2, 1), (3, 1), (4, 2), (5, 1), (6, 1);
    INSERT INTO stato_storico (atto_id, stato, data, provenienza) VALUES (1, 'proposta', '2026-01-10', 'agente');
  `);

  const iter = await archivioRicerche.iterDaControllare();

  assert.deepEqual(
    iter.map((g) => [g.giurisdizione, g.numero, g.ultimaPartitaIl, g.atti.map((a) => [a.id, a.identificativo, a.stato, a.ultimaDataStato])]),
    [
      ["italia", 1, null, [[2, "DDL 10", "approvato", null]]],
      ["ue", 1, null, [[1, "COM(2025) 1", "proposta", "2026-01-10"]]],
    ],
  );
});

test("apriEsecuzione e iterDaControllare: la Ricerca di iter si registra con Giurisdizione e gruppo, l'ultima partita esclude le saltate", async (t) => {
  const postgres = await postgresDiProva(t);
  const { archivioRicerche } = await import("./ricerche");
  await postgres.exec(`
    INSERT INTO tema (id, nome, monitorato) VALUES (1, 'Clima', true);
    INSERT INTO atto_normativo (id, titolo, identificativo_ufficiale, giurisdizione, tipo, stato) VALUES
      (1, 'Seguito UE', 'COM(2025) 1', 'ue', 'direttiva', 'proposta');
    INSERT INTO atto_tema (atto_id, tema_id) VALUES (1, 1);
  `);

  const apertura = await archivioRicerche.apriEsecuzione({
    avviataIl: AVVIO,
    daAvviare: [{ tipo: "iter", giurisdizione: "ue", id: 1 }],
    saltate: [],
    bloccanteDal: DUE_ORE_PRIMA,
  });
  assert.equal(apertura.esito, "aperta");
  if (apertura.esito !== "aperta") return;
  assert.deepEqual(apertura.ricerche.map((r) => r.riferimento), [{ tipo: "iter", giurisdizione: "ue", id: 1 }]);
  await postgres.exec(`UPDATE esecuzione_ricerca SET esito = 'completata'`);
  await archivioRicerche.apriEsecuzione({
    avviataIl: new Date(AVVIO.getTime() + 7 * 24 * 60 * 60 * 1000),
    daAvviare: [],
    saltate: [{ tipo: "iter", giurisdizione: "ue", id: 1 }],
    bloccanteDal: AVVIO,
  });

  const [gruppo] = await archivioRicerche.iterDaControllare();
  assert.deepEqual(gruppo.ultimaPartitaIl, comeLetta(AVVIO.toISOString()));
});

test("ultimaEsecuzione: la Ricerca di iter porta il nome «Iter» e la Giurisdizione", async (t) => {
  const postgres = await postgresDiProva(t);
  const { archivioRicerche } = await import("./ricerche");
  await archivioRicerche.apriEsecuzione({
    avviataIl: AVVIO,
    daAvviare: [{ tipo: "iter", giurisdizione: "italia", id: 1 }],
    saltate: [],
    bloccanteDal: DUE_ORE_PRIMA,
  });
  void postgres;

  const { ultimaEsecuzione } = await import("./ricerche");
  const ultima = await ultimaEsecuzione();

  assert.deepEqual(ultima?.ricerche.map((r) => [r.tipo, r.fonte]), [["per_iter", "Iter Italia"]]);
});

test("il check della Ricerca di iter: senza Giurisdizione o con una Fonte non si registra", async (t) => {
  const postgres = await postgresDiProva(t);
  await postgres.exec(`INSERT INTO tema (id, nome) VALUES (1, 'Clima')`);
  await assert.rejects(postgres.exec(`INSERT INTO esecuzione_ricerca (tipo) VALUES ('per_iter')`));
  await assert.rejects(postgres.exec(`INSERT INTO esecuzione_ricerca (tipo, giurisdizione, gruppo) VALUES ('per_tema', 'ue', 1)`));
});
