import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Novita } from "@/db/novita";
import { ElencoNovita } from "./elenco-novita";

const html = (novita: Novita[], giorni = 30) => renderToStaticMarkup(createElement(ElencoNovita, { novita, giorni }));

test("ogni Novità rimanda all'Atto o alla Notizia", () => {
  const out = html([
    { tipo: "atto", attoId: 7, titolo: "Direttiva CSRD", data: "2026-12-02" },
    { tipo: "stato", attoId: 8, titolo: "Regolamento X", stato: "in_vigore", data: "2026-12-05" },
    { tipo: "notizia", notiziaId: 3, titolo: "Rinvio della CSDDD", fonte: "Sole 24 Ore", data: "2026-12-03" },
  ]);

  assert.match(out, /href="\/normative\/7"[^>]*>Direttiva CSRD</);
  assert.match(out, /href="\/normative\/8"[^>]*>Regolamento X</);
  assert.match(out, /href="\/notizie\?notizia=3"[^>]*>Rinvio della CSDDD</);
  assert.match(out, /Nuovo Atto/);
  assert.match(out, /Stato: In vigore/);
  assert.match(out, /Sole 24 Ore/);
});

test("senza Novità il periodo scelto è nominato nel messaggio", () => {
  assert.match(html([], 7), /Nessuna novità negli ultimi 7 giorni/);
});

test("i filtri per periodo sono link e quello attivo è segnato", () => {
  const out = html([], 90);

  assert.match(out, /href="\/novita\?giorni=7"/);
  assert.match(out, /href="\/novita\?giorni=30"/);
  assert.match(out, /aria-current="true"[^>]*>Ultimi 90 giorni</);
});
