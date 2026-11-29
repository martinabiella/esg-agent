import { test } from "node:test";
import assert from "node:assert/strict";
import { filtraFonti, tipoFonteDaParams } from "./filtri-fonti";

const fonti = [
  { nome: "EUR-Lex", url: "https://eur-lex.europa.eu", tipo: "ufficiale" as const },
  { nome: "Testata di settore", url: "https://esempio.it/news", tipo: "editoriale" as const },
];

test("il tipo è letto solo se valido", () => {
  assert.equal(tipoFonteDaParams("ufficiale"), "ufficiale");
  assert.equal(tipoFonteDaParams("altro"), null);
  assert.equal(tipoFonteDaParams(["ufficiale"]), null);
  assert.equal(tipoFonteDaParams(undefined), null);
});

test("filtra per tipo e per testo (nome o indirizzo)", () => {
  assert.deepEqual(filtraFonti(fonti, { q: null, tipo: "editoriale" }).map((f) => f.nome), ["Testata di settore"]);
  assert.deepEqual(filtraFonti(fonti, { q: "EUROPA", tipo: null }).map((f) => f.nome), ["EUR-Lex"]);
  assert.equal(filtraFonti(fonti, { q: "eur", tipo: "editoriale" }).length, 0);
  assert.equal(filtraFonti(fonti, { q: null, tipo: null }).length, 2);
});
