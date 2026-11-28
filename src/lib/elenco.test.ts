import { test } from "node:test";
import assert from "node:assert/strict";
import {
  indirizzoElenco,
  numeriPagina,
  ordineDaParams,
  ordineSuccessivo,
  paginaDaParams,
  paginazione,
} from "./elenco";

test("la pagina richiesta è letta solo se è un intero positivo", () => {
  assert.equal(paginaDaParams("3"), 3);
  for (const v of [undefined, "", "0", "-2", "abc", "1.5", ["2"], "9999999"]) {
    assert.equal(paginaDaParams(v as string), 1, String(v));
  }
});

test("paginazione: totali, intervallo e pagina oltre l'ultima", () => {
  assert.deepEqual(paginazione(60, 2), { pagina: 2, pagine: 3, da: 26, a: 50, offset: 25 });
  assert.deepEqual(paginazione(60, 99), { pagina: 3, pagine: 3, da: 51, a: 60, offset: 50 });
  assert.deepEqual(paginazione(0, 1), { pagina: 1, pagine: 1, da: 0, a: 0, offset: 0 });
  assert.equal(paginazione(25, 1).pagine, 1);
  assert.equal(paginazione(26, 1).pagine, 2);
});

test("numeriPagina: salti segnati con null", () => {
  assert.deepEqual(numeriPagina(1, 3), [1, 2, 3]);
  assert.deepEqual(numeriPagina(1, 10), [1, 2, null, 10]);
  assert.deepEqual(numeriPagina(5, 10), [1, null, 4, 5, 6, null, 10]);
  assert.deepEqual(numeriPagina(10, 10), [1, null, 9, 10]);
  assert.deepEqual(numeriPagina(1, 1), [1]);
});

test("ordine: crescente, decrescente e colonna non ammessa", () => {
  const predefinito = { colonna: "titolo", discendente: false } as const;
  const ammesse = ["titolo", "stato"] as const;
  assert.deepEqual(ordineDaParams("stato", ammesse, predefinito), { colonna: "stato", discendente: false });
  assert.deepEqual(ordineDaParams("-stato", ammesse, predefinito), { colonna: "stato", discendente: true });
  assert.deepEqual(ordineDaParams("password", ammesse, predefinito), predefinito);
  assert.deepEqual(ordineDaParams(undefined, ammesse, predefinito), predefinito);
});

test("ordine successivo: stessa colonna inverte, altra colonna parte crescente", () => {
  assert.deepEqual(ordineSuccessivo({ colonna: "titolo", discendente: false }, "titolo"), { colonna: "titolo", discendente: true });
  assert.deepEqual(ordineSuccessivo({ colonna: "titolo", discendente: true }, "stato"), { colonna: "stato", discendente: false });
});

test("indirizzoElenco: toglie vuoti e predefiniti", () => {
  assert.equal(indirizzoElenco("/normative", { stato: "in_vigore", tema: null, q: "", pagina: 1 }, { pagina: "1" }), "/normative?stato=in_vigore");
  assert.equal(indirizzoElenco("/normative", {}), "/normative");
  assert.equal(indirizzoElenco("/normative", { q: "carbon border", pagina: 2 }, { pagina: "1" }), "/normative?q=carbon+border&pagina=2");
});
