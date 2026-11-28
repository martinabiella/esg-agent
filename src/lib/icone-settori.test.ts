import { test } from "node:test";
import assert from "node:assert/strict";
import { iconaDelSettore } from "./icone-settori";

// I venti Settori del seed (src/db/seed-settori.ts): ognuno ha la sua icona, nessuno finisce su «generico».
const ATTESE: Record<string, string> = {
  "Energia e utilities": "energia",
  "Petrolio e gas": "petrolio",
  Chimica: "chimica",
  "Metallurgia e siderurgia": "metallurgia",
  "Cemento e materiali da costruzione": "costruzioni",
  "Costruzioni e immobiliare": "costruzioni",
  "Automotive e trasporti": "trasporti",
  "Logistica e spedizioni": "logistica",
  Agroalimentare: "agroalimentare",
  Agricoltura: "agricoltura",
  "Agricoltura e silvicoltura": "agricoltura",
  "Tessile e moda": "moda",
  "Beni di consumo e retail": "retail",
  "Elettronica e tecnologia": "tecnologia",
  "Servizi finanziari": "finanza",
  Assicurazioni: "assicurazioni",
  "Servizi professionali": "servizi",
  "Sanità e farmaceutica": "sanita",
  "Turismo e ospitalità": "turismo",
  "Gestione rifiuti e acqua": "rifiuti",
  "Media e telecomunicazioni": "media",
};

for (const [nome, icona] of Object.entries(ATTESE)) {
  test(`icona del Settore «${nome}»`, () => assert.equal(iconaDelSettore(nome), icona));
}

test("un Settore sconosciuto ha l'icona generica, senza distinguere le maiuscole", () => {
  assert.equal(iconaDelSettore("Settore nuovo"), "generico");
  assert.equal(iconaDelSettore("ENERGIA"), "energia");
  assert.equal(iconaDelSettore(""), "generico");
});
