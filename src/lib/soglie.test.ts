import { test } from "node:test";
import assert from "node:assert/strict";
import { righeSoglie, riepilogoSoglie } from "./soglie";

test("mostra le Soglie calcolabili in modo leggibile", () => {
  assert.deepEqual(
    righeSoglie({
      versione: 1, minimoSoglie: 1,
      soglie: [{ campo: "dipendenti", minimo: 250 }, { campo: "paesi", paesi: ["IT"] }],
    }),
    ["dipendenti: minimo 250", "paesi: tra IT", "Da rispettare: 1 su 2"],
  );
});

test("le forme vecchie restano leggibili", () => {
  assert.deepEqual(righeSoglie({ dipendenti_minimo: 250 }), ["dipendenti minimo: 250"]);
  assert.deepEqual(righeSoglie(null), []);
});


test("riepilogoSoglie: chip e regola «tutte» di default", () => {
  const r = riepilogoSoglie({
    soglie: [
      { campo: "dipendenti", massimo: 250 },
      { campo: "paesi", paesi: ["Italia"] },
    ],
  });
  assert.deepEqual(r.chip, [
    { etichetta: "Dipendenti", valore: "massimo 250" },
    { etichetta: "Paesi", valore: "tra Italia" },
  ]);
  assert.equal(r.regola, "tutte");
});

test("riepilogoSoglie: regola «almeno N su M» quando minimoSoglie è più basso", () => {
  const r = riepilogoSoglie({
    minimoSoglie: 2,
    soglie: [
      { campo: "dipendenti", minimo: 10 },
      { campo: "fatturato", minimo: 5 },
      { campo: "paesi", paesi: ["Italia"] },
    ],
  });
  assert.equal(r.chip.length, 3);
  assert.equal(r.regola, "almeno 2 su 3");
});

test("riepilogoSoglie: una forma sconosciuta non perde le righe e non inventa una regola", () => {
  const r = riepilogoSoglie([{ qualcosa: 1 }]);
  assert.equal(r.chip.length, 1);
  assert.equal(r.regola, null);
});

test("riepilogoSoglie: nessuna Soglia", () => {
  assert.deepEqual(riepilogoSoglie(null), { chip: [], regola: null });
});

test("riepilogoSoglie: numeri grandi leggibili, euro per il fatturato", () => {
  const r = riepilogoSoglie({ soglie: [{ campo: "fatturato", minimo: 50000000 }, { campo: "dipendenti", minimo: 250 }] });
  assert.deepEqual(r.chip.map((c) => c.valore), ["minimo 50.000.000 €", "minimo 250"]);
});
