import { test } from "node:test";
import assert from "node:assert/strict";
import { vistaNotizieDaParams } from "./filtri-notizie";

test("senza parametri: tutte, prima pagina, dalla più recente", () => {
  assert.deepEqual(vistaNotizieDaParams({}), {
    filtri: { vista: "tutte", q: null },
    pagina: 1,
    ordine: { colonna: "data", discendente: true },
  });
});

test("tab, ricerca, pagina e ordine validi sono letti", () => {
  const v = vistaNotizieDaParams({ vista: "controllare", q: " carbon ", pagina: "2", ordine: "titolo" });
  assert.deepEqual(v.filtri, { vista: "controllare", q: "carbon" });
  assert.equal(v.pagina, 2);
  assert.deepEqual(v.ordine, { colonna: "titolo", discendente: false });
});

test("valori non validi tornano al predefinito", () => {
  const v = vistaNotizieDaParams({ vista: "tutto", q: "x", pagina: "-1", ordine: "url" });
  assert.deepEqual(v.filtri, { vista: "tutte", q: null });
  assert.equal(v.pagina, 1);
  assert.equal(v.ordine.colonna, "data");
});
