import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { modelloIlike, pulisciRicerca } from "./ricerca";

describe("pulisciRicerca", () => {
  it("normalizza gli spazi", () => {
    assert.equal(pulisciRicerca("  carbon   border "), "carbon border");
  });
  it("ignora testi troppo corti o assenti", () => {
    assert.equal(pulisciRicerca("a"), null);
    assert.equal(pulisciRicerca("   "), null);
    assert.equal(pulisciRicerca(undefined), null);
    assert.equal(pulisciRicerca(["a", "b"]), null);
  });
  it("limita la lunghezza", () => {
    assert.equal(pulisciRicerca("x".repeat(500))?.length, 100);
  });
});

describe("modelloIlike", () => {
  it("cerca % e _ come caratteri normali", () => {
    assert.equal(modelloIlike("100%_ok"), "%100\\%\\_ok%");
    assert.equal(modelloIlike("a\\b"), "%a\\\\b%");
  });
});
