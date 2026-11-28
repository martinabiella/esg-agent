import assert from "node:assert/strict";
import test from "node:test";
import { chiaveIdentificativo } from "@/lib/atto-citato";
import { postgresDiProva } from "./test/postgres";

test("Postgres usa la stessa chiave del catalogo e impedisce i doppioni nella stessa Giurisdizione", async (t) => {
  const postgres = await postgresDiProva(t);
  const esempi = [
    ["italia", "D.L. 177/2026"], ["italia", "177/2026"],
    ["italia", "D. Lgs. n. 125/2024"], ["italia", "D.P.R. 445/2000"],
    ["italia", "A.C. 3133/2026"], ["italia", "A.S. 3133/2026"],
    ["ue", "COM(2026)590final"], ["ue", "COM(2026)\u00a0590 definitivo"],
    ["ue", "COM(2026)590 def."], ["ue", "Direttiva (UE) 2022/2464"],
    ["ue", "Regolamento (UE) 2022/2464"], ["ue", "177/2026"],
  ] as const;
  for (const [giurisdizione, identificativo] of esempi) {
    const { rows } = await postgres.query("SELECT chiave_identificativo($1, $2) AS chiave", [identificativo, giurisdizione]);
    assert.deepEqual(rows, [{ chiave: chiaveIdentificativo(identificativo, giurisdizione) }]);
  }
  const inserisci = (identificativo: string, giurisdizione: "ue" | "italia") => postgres.query(
    "INSERT INTO atto_normativo (titolo, identificativo_ufficiale, giurisdizione, tipo, stato) VALUES ('Test', $1, $2, $3, 'proposta')",
    [identificativo, giurisdizione, giurisdizione === "ue" ? "direttiva" : "legge"],
  );
  await inserisci("177/2026", "italia");
  await assert.rejects(inserisci("D.L. 177/2026", "italia"), { code: "23505" });
  await inserisci("177/2026", "ue");
  await inserisci("COM(2026)590final", "ue");
  await assert.rejects(inserisci("COM(2026) 590 definitivo", "ue"), { code: "23505" });
});
