import assert from "node:assert/strict";
import test from "node:test";
import { proponiPulizia, type CandidatoPulizia } from "./pulizia";

const base: CandidatoPulizia = {
  id: 1,
  titolo: "Atto",
  stato: "in_vigore",
  temi: [{ nome: "Clima", monitorato: true }],
  notizie: [{ id: 1, titolo: "N", oggetto: true }],
  clientiToccati: 2,
};
const motivi = (c: Partial<CandidatoPulizia>) =>
  proponiPulizia([{ ...base, ...c }]).flatMap((g) => (g.atti.length ? [g.motivo] : []));

test("un Atto con Tema monitorato, Notizia oggetto e Clienti non è proposto", () => {
  assert.deepEqual(motivi({}), []);
});

test("nessun Tema monitorato: senza Temi o con soli Temi non monitorati", () => {
  assert.deepEqual(motivi({ temi: [] }), ["nessun_tema"]);
  assert.deepEqual(motivi({ temi: [{ nome: "X", monitorato: false }] }), ["nessun_tema"]);
});

test("nato per citazione: ha Notizie e nessuna lo tratta come oggetto (oggetto vuoto compreso)", () => {
  assert.deepEqual(motivi({ notizie: [{ id: 1, titolo: "N", oggetto: false }] }), ["per_citazione"]);
  assert.deepEqual(motivi({ notizie: [{ id: 1, titolo: "N", oggetto: null }] }), ["per_citazione"]);
  assert.deepEqual(
    motivi({ notizie: [{ id: 1, titolo: "N", oggetto: false }, { id: 2, titolo: "M", oggetto: true }] }),
    [],
  );
});

test("senza Notizie non è nato per citazione", () => {
  assert.deepEqual(motivi({ notizie: [] }), []);
});

test("nessun Cliente a cui si applica", () => {
  assert.deepEqual(motivi({ clientiToccati: 0 }), ["nessun_cliente"]);
});

test("un Atto abrogato non è proposto per mancanza di Clienti: non viene valutato", () => {
  assert.deepEqual(motivi({ stato: "abrogato", clientiToccati: 0 }), []);
});

test("un Atto con più motivi compare in ogni gruppo, e i gruppi senza Atti restano vuoti", () => {
  const gruppi = proponiPulizia([{ ...base, temi: [], clientiToccati: 0 }]);
  assert.deepEqual(gruppi.map((g) => [g.motivo, g.atti.length]), [
    ["nessun_tema", 1],
    ["per_citazione", 0],
    ["nessun_cliente", 1],
  ]);
});
