import assert from "node:assert/strict";
import test from "node:test";
import { postgresDiProva } from "./test/postgres";

const DATI = `
  INSERT INTO tema (id, nome, monitorato) VALUES (1, 'Clima', true), (2, 'Vecchio', false);
  INSERT INTO atto_normativo (id, titolo, giurisdizione, tipo, stato, provenienza_contenuti, non_rilevante)
  VALUES (1, 'Agente B', 'ue', 'direttiva', 'in_vigore', 'agente', false),
         (2, 'Agente A', 'italia', 'decreto', 'proposta', 'agente', false),
         (3, 'Confermato o modificato', 'ue', 'direttiva', 'in_vigore', 'persona', false),
         (4, 'Già Non rilevante', 'ue', 'direttiva', 'in_vigore', 'agente', true);
  INSERT INTO atto_tema (atto_id, tema_id) VALUES (1, 1), (1, 2), (2, 2);
  INSERT INTO notizia (id, titolo, fonte, url) VALUES (1, 'N1', 'F', 'https://e.org/1'), (2, 'N2', 'F', 'https://e.org/2');
  INSERT INTO notizia_atto (notizia_id, atto_id, oggetto) VALUES (1, 1, true), (2, 1, false), (2, 2, NULL);
`;

test("attiDellAgenteNonConfermati: solo Atti dell'agente non Non rilevanti, con Temi e Notizie", async (t) => {
  const postgres = await postgresDiProva(t);
  const { attiDellAgenteNonConfermati } = await import("./pulizia");
  await postgres.exec(DATI);

  const atti = await attiDellAgenteNonConfermati();

  assert.deepEqual(atti.map((a) => a.id), [2, 1]);
  assert.deepEqual(atti[1].temi, [{ nome: "Clima", monitorato: true }, { nome: "Vecchio", monitorato: false }]);
  assert.deepEqual(atti[1].notizie, [{ id: 1, titolo: "N1", oggetto: true }, { id: 2, titolo: "N2", oggetto: false }]);
  assert.deepEqual(atti[0].notizie, [{ id: 2, titolo: "N2", oggetto: null }]);
});

test("segnaNonRilevanti: segna solo gli Atti dell'agente ancora da confermare e dice quanti", async (t) => {
  const postgres = await postgresDiProva(t);
  const { segnaNonRilevanti } = await import("./pulizia");
  await postgres.exec(DATI);

  // 3 è stato confermato da una persona, 4 è già Non rilevante, 99 non esiste.
  assert.equal(await segnaNonRilevanti([1, 3, 4, 99]), 1);

  assert.deepEqual((await postgres.query(`SELECT id FROM atto_normativo WHERE non_rilevante ORDER BY id`)).rows, [
    { id: 1 },
    { id: 4 },
  ]);
});

test("segnaNonRilevanti: senza id non fa nulla", async (t) => {
  await postgresDiProva(t);
  const { segnaNonRilevanti } = await import("./pulizia");
  assert.equal(await segnaNonRilevanti([]), 0);
});
