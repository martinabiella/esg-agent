import { test } from "node:test";
import assert from "node:assert/strict";
import { filtraClienti } from "./filtri-clienti";

const clienti = [
  { ragioneSociale: "Alba Energia S.p.A.", attivitaSpecifica: "Distribuzione di gas", note: null, settori: [{ id: 1 }] },
  { ragioneSociale: "Bolton", attivitaSpecifica: "Tessuti", note: "Cliente storico", settori: [{ id: 2 }, { id: 3 }] },
];

test("senza filtri restano tutti", () => {
  assert.equal(filtraClienti(clienti, { q: null, settoreId: null }).length, 2);
});

test("la ricerca guarda ragione sociale, attività e note, senza distinguere le maiuscole", () => {
  assert.deepEqual(filtraClienti(clienti, { q: "GAS", settoreId: null }).map((c) => c.ragioneSociale), ["Alba Energia S.p.A."]);
  assert.deepEqual(filtraClienti(clienti, { q: "storico", settoreId: null }).map((c) => c.ragioneSociale), ["Bolton"]);
});

test("il Settore filtra, e si combina con la ricerca", () => {
  assert.deepEqual(filtraClienti(clienti, { q: null, settoreId: 3 }).map((c) => c.ragioneSociale), ["Bolton"]);
  assert.equal(filtraClienti(clienti, { q: "alba", settoreId: 3 }).length, 0);
});
