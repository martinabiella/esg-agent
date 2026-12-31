import { test } from "node:test";
import assert from "node:assert/strict";
import type { AttoCatalogo } from "./atto-citato";
import { decidiAttiNuovi } from "./atti-nuovi";
import type { AttoCandidato } from "./output-ricerca";

const ORA = new Date("2026-11-19T10:00:00Z");

const settori = [
  { id: 1, nome: "Energia" },
  { id: 2, nome: "Finanza e assicurazioni" },
];

// I Temi monitorati: gli unici che un Atto nuovo può ricevere.
const TEMI = ["Rendicontazione di sostenibilità", "Clima ed energia"];

const candidato: AttoCandidato = {
  identificativoUfficiale: "32022L2464",
  titolo: "Direttiva CSRD",
  giurisdizione: "ue",
  tipo: "direttiva",
  stato: "in_vigore",
  urlTesto: "https://eur-lex.europa.eu/eli/dir/2022/2464/oj",
  summary: "Estende la rendicontazione di sostenibilità.",
  criteriTesto: "Grandi imprese.",
  soglie: [{ campo: "dipendenti", minimo: "250", massimo: "", paesi: [] }],
  tuttiISettori: false,
  settori: ["Energia"],
  temi: ["Rendicontazione di sostenibilità"],
  daNotizia: "https://www.esempio.it/omnibus",
  discrepanze: [],
};

// Come l'agente cita un candidato in una Notizia di cui è l'oggetto.
const citazione = (c: AttoCandidato) => ({
  identificativoUfficiale: c.identificativoUfficiale,
  titolo: c.titolo,
  giurisdizione: c.giurisdizione,
});

// La decisione quando ogni candidato è l'oggetto di una Notizia.
const decidi = (...[candidati, ...altri]: Parameters<typeof decidiAttiNuovi> extends [...infer P, unknown] ? P : never) =>
  decidiAttiNuovi(candidati, ...altri, candidati.map(citazione));

const catalogo = (...atti: Partial<AttoCatalogo>[]): AttoCatalogo[] =>
  atti.map((a, i) => ({
    id: i + 1,
    titolo: "Altro atto",
    identificativoUfficiale: null,
    giurisdizione: "ue",
    nonRilevante: false,
    ...a,
  }));

test("un candidato nuovo con identificativo diventa un Atto da creare, con origine nel summary", () => {
  const { daCreare, scartati } = decidi([candidato], [], settori, ORA, TEMI);
  assert.deepEqual(scartati, []);
  assert.deepEqual(daCreare, [
    {
      identificativoUfficiale: "32022L2464",
      titolo: "Direttiva CSRD",
      giurisdizione: "ue",
      tipo: "direttiva",
      stato: "in_vigore",
      summary: "[Agente] Dati presi da: https://www.esempio.it/omnibus\n\nEstende la rendicontazione di sostenibilità.",
      urlTesto: "https://eur-lex.europa.eu/eli/dir/2022/2464/oj",
      criteriTesto: "Grandi imprese.",
      criteriSoglie: { versione: 1, minimoSoglie: 1, soglie: [{ campo: "dipendenti", minimo: 250, massimo: null }] },
      tuttiISettori: false,
      settori: [1],
      temi: ["Rendicontazione di sostenibilità"],
    },
  ]);
});

test("le discordanze segnalate dall'agente finiscono in testa al summary", () => {
  const { daCreare } = decidi(
    [{ ...candidato, discrepanze: ["Stato: «proposta» secondo A, «in vigore» secondo B."] }],
    [],
    settori,
    ORA,
    TEMI,
  );
  assert.match(
    daCreare[0].summary,
    /^\[Agente\] Dati presi da: .*\n\[Agente\] Dati discordanti: Stato: «proposta» secondo A, «in vigore» secondo B\.\n\nEstende/,
  );
});

test("senza identificativo ufficiale non si crea nessun Atto", () => {
  for (const identificativoUfficiale of [null, "   "]) {
    const { daCreare, scartati } = decidi([{ ...candidato, identificativoUfficiale }], [], settori, ORA, TEMI);
    assert.deepEqual(daCreare, []);
    assert.equal(scartati.length, 1);
    assert.match(scartati[0].motivo, /identificativo/i);
  }
});

test("un Atto già in catalogo non si ricrea, anche se l'identificativo ha spazi o maiuscole diverse", () => {
  const { daCreare, scartati } = decidi(
    [{ ...candidato, identificativoUfficiale: "32022l 2464" }],
    catalogo({ identificativoUfficiale: "32022L2464", titolo: "CSRD" }),
    settori,
    ORA,
    TEMI,
  );
  assert.deepEqual(daCreare, []);
  assert.deepEqual(scartati, []);
});

test("un Atto Non rilevante non viene riproposto", () => {
  const { daCreare, scartati } = decidi(
    [candidato],
    catalogo({ identificativoUfficiale: "32022L2464", nonRilevante: true }),
    settori,
    ORA,
    TEMI,
  );
  assert.deepEqual(daCreare, []);
  assert.deepEqual(scartati, []);
});

test("un candidato ambiguo (due Atti senza identificativo con lo stesso titolo) non crea nulla", () => {
  const { daCreare, scartati } = decidi(
    [candidato],
    catalogo({ titolo: "Direttiva CSRD" }, { titolo: "direttiva csrd" }),
    settori,
    ORA,
    TEMI,
  );
  assert.deepEqual(daCreare, []);
  assert.equal(scartati.length, 1);
  assert.match(scartati[0].motivo, /ambigu/i);
});

test("Tipo incoerente con la Giurisdizione: nessun Atto, il motivo dice quale", () => {
  const { daCreare, scartati } = decidi([{ ...candidato, tipo: "decreto_legislativo" }], [], settori, ORA, TEMI);
  assert.deepEqual(daCreare, []);
  assert.match(scartati[0].motivo, /non è un Tipo valido/);
});

test("soglie non valide: nessun Atto", () => {
  const soglie = [{ campo: "dipendenti" as const, minimo: "500", massimo: "100", paesi: [] }];
  const { daCreare, scartati } = decidi([{ ...candidato, soglie }], [], settori, ORA, TEMI);
  assert.deepEqual(daCreare, []);
  assert.match(scartati[0].motivo, /minimo/i);
});

test("un Settore inesistente non si crea: l'Atto nasce con i soli Settori noti, anche scritti con altre maiuscole", () => {
  const { daCreare } = decidi(
    [{ ...candidato, settori: ["energia", "Esplorazione spaziale", "FINANZA E ASSICURAZIONI"] }],
    [],
    settori,
    ORA,
    TEMI,
  );
  assert.deepEqual(daCreare[0].settori, [1, 2]);
});

test("«tutti i Settori» esclude i Settori specifici", () => {
  const tutti = decidi([{ ...candidato, tuttiISettori: true, settori: ["Energia"] }], [], settori, ORA, TEMI);
  assert.equal(tutti.daCreare[0].tuttiISettori, true);
  assert.deepEqual(tutti.daCreare[0].settori, []);
});

test("i Temi sono solo quelli monitorati, scritti come nel catalogo e senza doppioni: quelli inventati si perdono", () => {
  const temi = ["RENDICONTAZIONE DI SOSTENIBILITÀ", " rendicontazione di sostenibilità ", "Cibersicurezza", "clima ed energia"];
  const { daCreare } = decidi([{ ...candidato, temi }], [], settori, ORA, TEMI);
  assert.deepEqual(daCreare[0].temi, ["Rendicontazione di sostenibilità", "Clima ed energia"]);
});

test("senza Temi monitorati un Atto nuovo nasce senza Temi", () => {
  const { daCreare } = decidi([candidato], [], settori, ORA, []);
  assert.deepEqual(daCreare[0].temi, []);
});

test("lo stesso Atto proposto due volte nell'output si crea una volta sola", () => {
  const { daCreare } = decidi(
    [candidato, { ...candidato, identificativoUfficiale: "32022l2464", titolo: "CSRD (bis)" }],
    [],
    settori,
    ORA,
    TEMI,
  );
  assert.deepEqual(daCreare.map((a) => a.titolo), ["Direttiva CSRD"]);
});


test("se il primo candidato con un identificativo non è valido, il secondo con lo stesso identificativo si prova", () => {
  const { daCreare, scartati } = decidi(
    [{ ...candidato, tipo: "decreto_legislativo" }, { ...candidato, titolo: "CSRD corretta" }],
    [],
    settori,
    ORA,
    TEMI,
  );
  assert.equal(scartati.length, 1);
  assert.deepEqual(daCreare.map((a) => a.titolo), ["CSRD corretta"]);
});

test("un candidato valido senza Settori del catalogo diventa un Atto senza Settori", () => {
  for (const nomi of [[], ["Settore inventato"]]) {
    const { daCreare, scartati } = decidi([{ ...candidato, settori: nomi }], [], settori, ORA, TEMI);
    assert.deepEqual(scartati, []);
    assert.deepEqual(daCreare.map((a) => ({ settori: a.settori, tuttiISettori: a.tuttiISettori })), [
      { settori: [], tuttiISettori: false },
    ]);
  }
});

test("oltre 20 candidati validi per Ricerca si creano i primi 20, gli altri si scartano con il motivo", () => {
  const molti = Array.from({ length: 22 }, (_, i) => ({
    ...candidato,
    identificativoUfficiale: `3202R${1000 + i}`,
    titolo: `Regolamento numero ${i}`,
  }));
  const { daCreare, scartati } = decidi(molti, [], settori, ORA, TEMI);
  assert.deepEqual(daCreare.map((a) => a.identificativoUfficiale), molti.slice(0, 20).map((c) => c.identificativoUfficiale));
  assert.deepEqual(scartati.map((s) => s.posizione), [21, 22]);
  assert.match(scartati[0].motivo, /tetto di 20/);
});

test("un candidato già abrogato non diventa Atto: l'agente non porta nel catalogo norme che non valgono più", () => {
  const { daCreare, scartati } = decidi([{ ...candidato, stato: "abrogato" }], [], settori, ORA, TEMI);
  assert.deepEqual(daCreare, []);
  assert.match(scartati[0].motivo, /abrogato/);
});

test("un candidato che nessuna Notizia ha come oggetto non diventa Atto", () => {
  const csddd: AttoCandidato = { ...candidato, identificativoUfficiale: "32024L1760", titolo: "Direttiva CSDDD" };
  const { daCreare, scartati } = decidiAttiNuovi([candidato, csddd], [], settori, ORA, TEMI, [
    { identificativoUfficiale: "32024l1760", titolo: "CSDDD", giurisdizione: null },
  ]);

  assert.deepEqual(daCreare.map((a) => a.identificativoUfficiale), ["32024L1760"]);
  assert.deepEqual(scartati, [{ posizione: 1, titolo: "Direttiva CSRD", motivo: "solo citato: non è l'oggetto di nessuna Notizia" }]);
});
