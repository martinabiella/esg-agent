import assert from "node:assert/strict";
import test from "node:test";
import { postgresDiProva } from "./test/postgres";

const ADESSO = new Date("2026-12-08T10:00:00Z");

test("novitaDelPeriodo: un Atto creato dall'agente nel periodo compare, anche se già controllato", async (t) => {
  const postgres = await postgresDiProva(t);
  const { novitaDelPeriodo } = await import("./novita");
  await postgres.exec(`
    INSERT INTO atto_normativo (id, titolo, giurisdizione, tipo, stato, provenienza_contenuti, creato_dall_agente, creato_il)
    VALUES (1, 'Atto controllato', 'ue', 'direttiva', 'in_vigore', 'persona', true, '2026-12-01'),
           (2, 'Atto scritto a mano', 'ue', 'direttiva', 'in_vigore', 'persona', false, '2026-12-02');
  `);

  const novita = await novitaDelPeriodo(30, ADESSO);

  assert.deepEqual(
    novita.map((n) => [n.tipo, n.titolo]),
    [["atto", "Atto controllato"]],
  );
});

test("novitaDelPeriodo: esclude gli Atti fuori periodo e quelli Non rilevanti", async (t) => {
  const postgres = await postgresDiProva(t);
  const { novitaDelPeriodo } = await import("./novita");
  await postgres.exec(`
    INSERT INTO atto_normativo (id, titolo, giurisdizione, tipo, stato, creato_dall_agente, non_rilevante, creato_il)
    VALUES (1, 'Dentro', 'ue', 'direttiva', 'in_vigore', true, false, '2026-11-20'),
           (2, 'Troppo vecchio', 'ue', 'direttiva', 'in_vigore', true, false, '2026-10-01'),
           (3, 'Non rilevante', 'ue', 'direttiva', 'in_vigore', true, true, '2026-12-01');
  `);

  const novita = await novitaDelPeriodo(30, ADESSO);

  assert.deepEqual(novita.map((n) => n.titolo), ["Dentro"]);
});

test("novitaDelPeriodo: un cambio di Stato dell'agente nel periodo compare, anche se già visto", async (t) => {
  const postgres = await postgresDiProva(t);
  const { novitaDelPeriodo } = await import("./novita");
  await postgres.exec(`
    INSERT INTO atto_normativo (id, titolo, giurisdizione, tipo, stato, non_rilevante)
    VALUES (1, 'Atto A', 'ue', 'direttiva', 'in_vigore', false),
           (2, 'Atto Non rilevante', 'ue', 'direttiva', 'in_vigore', true);
    INSERT INTO stato_storico (atto_id, stato, data, provenienza, visto_il)
    VALUES (1, 'approvato', '2026-11-25', 'agente', '2026-11-26'),
           (1, 'in_vigore', '2026-09-01', 'agente', NULL),
           (1, 'in_discussione', '2026-11-27', 'persona', NULL),
           (2, 'approvato', '2026-11-28', 'agente', NULL);
  `);

  const novita = await novitaDelPeriodo(30, ADESSO);

  assert.deepEqual(
    novita.map((n) => [n.tipo, n.titolo]),
    [["stato", "Atto A"]],
  );
});

test("novitaDelPeriodo: una Notizia dell'agente collegata compare una volta sola, anche oltre i 30 giorni dell'Avviso", async (t) => {
  const postgres = await postgresDiProva(t);
  const { novitaDelPeriodo } = await import("./novita");
  await postgres.exec(`
    INSERT INTO atto_normativo (id, titolo, giurisdizione, tipo, stato, non_rilevante)
    VALUES (1, 'Atto A', 'ue', 'direttiva', 'in_vigore', false),
           (2, 'Atto B', 'ue', 'direttiva', 'in_vigore', false),
           (3, 'Atto Non rilevante', 'ue', 'direttiva', 'in_vigore', true);
    INSERT INTO notizia (id, titolo, fonte, url, provenienza_contenuti, segnala_novita, creato_il)
    VALUES (1, 'Notizia vecchia di 45 giorni', 'Sito', 'https://example.org/1', 'agente', true, '2026-10-24'),
           (2, 'Notizia a mano', 'Sito', 'https://example.org/2', 'persona', false, '2026-12-01'),
           (3, 'Notizia senza Atti', 'Sito', 'https://example.org/3', 'agente', false, '2026-12-01'),
           (4, 'Notizia solo su Non rilevante', 'Sito', 'https://example.org/4', 'agente', false, '2026-12-01');
    INSERT INTO notizia_atto (notizia_id, atto_id) VALUES (1, 1), (1, 2), (2, 1), (4, 3);
  `);

  const novita = await novitaDelPeriodo(90, ADESSO);
  assert.deepEqual(
    novita.map((n) => [n.tipo, n.titolo]),
    [["notizia", "Notizia vecchia di 45 giorni"]],
  );

  assert.deepEqual(await novitaDelPeriodo(30, ADESSO), []);
});

test("novitaDelPeriodo: le Novità sono in ordine cronologico, le più recenti per prime", async (t) => {
  const postgres = await postgresDiProva(t);
  const { novitaDelPeriodo } = await import("./novita");
  await postgres.exec(`
    INSERT INTO atto_normativo (id, titolo, giurisdizione, tipo, stato, creato_dall_agente, creato_il)
    VALUES (1, 'Atto creato il 2', 'ue', 'direttiva', 'in_vigore', true, '2026-12-02');
    INSERT INTO stato_storico (atto_id, stato, data, provenienza) VALUES (1, 'approvato', '2026-12-05', 'agente');
    INSERT INTO notizia (id, titolo, fonte, url, provenienza_contenuti, creato_il)
    VALUES (1, 'Notizia del 3', 'Sito', 'https://example.org/1', 'agente', '2026-12-03');
    INSERT INTO notizia_atto (notizia_id, atto_id) VALUES (1, 1);
  `);

  const novita = await novitaDelPeriodo(30, ADESSO);

  assert.deepEqual(novita.map((n) => [n.tipo, n.data]), [
    ["stato", "2026-12-05"],
    ["notizia", "2026-12-03"],
    ["atto", "2026-12-02"],
  ]);
});
