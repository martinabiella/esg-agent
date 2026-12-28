import { test } from "node:test";
import assert from "node:assert/strict";
import { riepilogoAgente } from "../app/panoramica/riepilogo-agente";

const ADESSO = new Date("2026-11-19T10:00:00Z");
const ricerca = (tipo: "per_fonte" | "per_tema", fonte: string | null) => ({
  tipo,
  fonte,
  esito: "completata" as const,
  notizieCreate: 1,
  attiCreati: 0,
});

test("riepilogoAgente: la barra conta solo le Fonti, i totali tutte le Ricerche", () => {
  const riepilogo = riepilogoAgente(
    { avviataIl: new Date("2026-11-19T06:00:00Z"), ricerche: [ricerca("per_tema", "Clima"), ricerca("per_tema", null)] },
    ADESSO,
  );

  assert.deepEqual(riepilogo?.fonti, []);
  assert.equal(riepilogo?.notizie, 2);
});
