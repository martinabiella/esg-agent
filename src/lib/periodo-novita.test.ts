import assert from "node:assert/strict";
import test from "node:test";
import { GIORNI_PREDEFINITI, PERIODI_NOVITA, giorniNovita } from "./periodo-novita";

test("giorniNovita: un periodo ammesso passa così com'è", () => {
  assert.equal(giorniNovita("7"), 7);
  assert.equal(giorniNovita("90"), 90);
});

test("giorniNovita: assente, ripetuto, non numerico o non ammesso torna al predefinito", () => {
  for (const valore of [undefined, "", "abc", "15", "-30", "30.5", "1e2", ["7", "90"]]) {
    assert.equal(giorniNovita(valore), GIORNI_PREDEFINITI, String(valore));
  }
});

test("il predefinito è uno dei periodi offerti", () => {
  assert.ok(PERIODI_NOVITA.some((p) => p.giorni === GIORNI_PREDEFINITI));
});
