import assert from "node:assert/strict";
import test from "node:test";
import { postgresDiProva } from "./test/postgres";

const ATTI = `
  INSERT INTO atto_normativo (id, titolo, identificativo_ufficiale, giurisdizione, tipo, stato, provenienza_contenuti, non_rilevante)
  VALUES (1, 'Atto B scartato', 'B/1', 'ue', 'direttiva', 'in_vigore', 'persona', true),
         (2, 'Atto A scartato', NULL, 'italia', 'decreto', 'abrogato', 'agente', true),
         (3, 'Atto normale', 'C/1', 'ue', 'direttiva', 'in_vigore', 'persona', false);
`;

test("elencoNonRilevanti: solo gli Atti Non rilevanti, in ordine di titolo", async (t) => {
  const postgres = await postgresDiProva(t);
  const { elencoNonRilevanti } = await import("./non-rilevanti");
  await postgres.exec(ATTI);

  const righe = await elencoNonRilevanti();

  assert.deepEqual(
    righe.map((r) => ({ id: r.id, giurisdizione: r.giurisdizione, stato: r.stato })),
    [
      { id: 2, giurisdizione: "italia", stato: "abrogato" },
      { id: 1, giurisdizione: "ue", stato: "in_vigore" },
    ],
  );
});

test("elencoNonRilevanti: senza Atti Non rilevanti la lista è vuota", async (t) => {
  const postgres = await postgresDiProva(t);
  const { elencoNonRilevanti } = await import("./non-rilevanti");
  await postgres.exec(ATTI);
  await postgres.exec(`UPDATE atto_normativo SET non_rilevante = false`);
  assert.deepEqual(await elencoNonRilevanti(), []);
});

test("ripristinaAtto: toglie il flag, l'Atto esce dalla lista e non tocca gli altri", async (t) => {
  const postgres = await postgresDiProva(t);
  const { elencoNonRilevanti, ripristinaAtto } = await import("./non-rilevanti");
  await postgres.exec(ATTI);

  assert.equal(await ripristinaAtto(1), true);

  assert.deepEqual((await elencoNonRilevanti()).map((r) => r.id), [2]);
  assert.deepEqual((await postgres.query(`SELECT id, non_rilevante FROM atto_normativo ORDER BY id`)).rows, [
    { id: 1, non_rilevante: false },
    { id: 2, non_rilevante: true },
    { id: 3, non_rilevante: false },
  ]);
});

test("ripristinaAtto: un Atto già rilevante o inesistente non è ripristinabile", async (t) => {
  const postgres = await postgresDiProva(t);
  const { ripristinaAtto } = await import("./non-rilevanti");
  await postgres.exec(ATTI);

  assert.equal(await ripristinaAtto(3), false);
  assert.equal(await ripristinaAtto(99), false);
});
