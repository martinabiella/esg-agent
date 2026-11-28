import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { costruisciPercorso } from "./percorso-stato";

describe("costruisciPercorso", () => {
  it("segna la tappa attuale e le date di ingresso", () => {
    const p = costruisciPercorso("in_discussione", [
      { stato: "in_discussione", data: "2026-11-19", provenienza: "agente" },
      { stato: "proposta", data: "2026-10-02", provenienza: "agente" },
    ]);
    assert.deepEqual(
      p.tappe.map((t) => [t.stato, t.condizione, t.data]),
      [
        ["proposta", "passata", "2026-10-02"],
        ["in_discussione", "adesso", "2026-11-19"],
        ["approvato", "futura", null],
        ["in_vigore", "futura", null],
      ],
    );
    assert.equal(p.tappe[1].provenienza, "agente");
  });

  it("una tappa saltata resta passata ma senza data", () => {
    const p = costruisciPercorso("in_vigore", [{ stato: "in_vigore", data: "2026-01-01", provenienza: "persona" }]);
    assert.deepEqual(p.tappe.map((t) => t.condizione), ["passata", "passata", "passata", "adesso"]);
    assert.equal(p.tappe[0].data, null);
  });

  it("al primo ingresso conta la data più vecchia", () => {
    const p = costruisciPercorso("in_vigore", [
      { stato: "in_vigore", data: "2026-05-01", provenienza: "persona" },
      { stato: "in_vigore", data: "2026-03-01", provenienza: "agente" },
    ]);
    assert.equal(p.tappe[3].data, "2026-03-01");
  });

  it("un Atto modificato è in vigore e porta la data dell'ultima modifica", () => {
    const p = costruisciPercorso("modificato", [
      { stato: "in_vigore", data: "2025-01-01", provenienza: "persona" },
      { stato: "modificato", data: "2026-06-01", provenienza: "persona" },
      { stato: "modificato", data: "2026-09-01", provenienza: "agente" },
    ]);
    assert.equal(p.tappe[3].condizione, "adesso");
    assert.equal(p.modificatoDal, "2026-09-01");
  });

  it("un Atto abrogato non ha tappa attuale", () => {
    const p = costruisciPercorso("abrogato", [
      { stato: "in_vigore", data: "2020-01-01", provenienza: "persona" },
      { stato: "abrogato", data: "2026-01-01", provenienza: "persona" },
    ]);
    assert.ok(p.tappe.every((t) => t.condizione !== "adesso"));
    assert.equal(p.tappe[3].condizione, "passata");
    assert.equal(p.tappe[0].condizione, "futura");
    assert.equal(p.abrogatoDal, "2026-01-01");
  });
});
