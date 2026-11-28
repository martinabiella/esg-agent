import { test } from "node:test";
import assert from "node:assert/strict";
import { type AttoCatalogo, chiaveIdentificativo, trovaAttoCitato } from "./atto-citato";

const CSRD: AttoCatalogo = {
  id: 1,
  titolo: "Direttiva (UE) 2022/2464 – rendicontazione societaria di sostenibilità (CSRD)",
  identificativoUfficiale: "32022L2464",
  giurisdizione: "ue",
  nonRilevante: false,
};
const DLGS_125: AttoCatalogo = {
  id: 2,
  titolo: "Decreto legislativo 6 settembre 2024, n. 125",
  identificativoUfficiale: "D.Lgs. 125/2024",
  giurisdizione: "italia",
  nonRilevante: false,
};
const CATALOGO = [CSRD, DLGS_125];

test("trovaAttoCitato: collega per identificativo ufficiale, senza badare a maiuscole e spazi", () => {
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: " 32022l2464 ", titolo: "CSRD", giurisdizione: null }, CATALOGO),
    { esito: "collegato", attoId: 1 },
  );
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: "d.lgs.125/2024", titolo: "Decreto CSRD", giurisdizione: "italia" }, CATALOGO),
    { esito: "collegato", attoId: 2 },
  );
});

test("trovaAttoCitato: senza identificativo collega per titolo normalizzato e Giurisdizione", () => {
  assert.deepEqual(
    trovaAttoCitato(
      {
        identificativoUfficiale: null,
        titolo: "  DIRETTIVA (UE) 2022/2464 - Rendicontazione societaria di sostenibilita  (csrd) ",
        giurisdizione: "ue",
      },
      CATALOGO,
    ),
    { esito: "collegato", attoId: 1 },
  );
});

test("trovaAttoCitato: il titolo da solo non basta, serve la stessa Giurisdizione", () => {
  const titolo = "Decreto legislativo 6 settembre 2024, n. 125";
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: null, titolo, giurisdizione: null }, CATALOGO),
    { esito: "assente" },
  );
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: null, titolo, giurisdizione: "ue" }, CATALOGO),
    { esito: "assente" },
  );
});

test("trovaAttoCitato: due Atti con lo stesso titolo e Giurisdizione sono ambigui", () => {
  const omonimi: AttoCatalogo[] = [
    { id: 10, titolo: "Decreto CAM edilizia", identificativoUfficiale: null, giurisdizione: "italia", nonRilevante: false },
    { id: 11, titolo: "Decreto C.A.M. Edilizia", identificativoUfficiale: null, giurisdizione: "italia", nonRilevante: false },
  ];
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: null, titolo: "decreto cam edilizia", giurisdizione: "italia" }, omonimi),
    { esito: "ambiguo" },
  );
});

test("trovaAttoCitato: un Atto Non rilevante è riconosciuto ma non collegato", () => {
  const escluso = { ...DLGS_125, nonRilevante: true };
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: "D.Lgs. 125/2024", titolo: "", giurisdizione: null }, [escluso]),
    { esito: "non_rilevante", attoId: 2 },
  );
});

test("trovaAttoCitato: con un identificativo sconosciuto il titolo vale solo per Atti senza identificativo", () => {
  const citato = {
    identificativoUfficiale: "32024L1760",
    titolo: CSRD.titolo,
    giurisdizione: "ue" as const,
  };
  assert.deepEqual(trovaAttoCitato(citato, CATALOGO), { esito: "assente" });
  const senzaIdentificativo = { ...CSRD, identificativoUfficiale: null };
  assert.deepEqual(trovaAttoCitato(citato, [senzaIdentificativo]), { esito: "collegato", attoId: 1 });
});

test("trovaAttoCitato: titolo vuoto o di sola punteggiatura non riconosce nulla", () => {
  const vuoto = { ...CSRD, id: 3, titolo: "—" };
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: null, titolo: " – ", giurisdizione: "ue" }, [vuoto]),
    { esito: "assente" },
  );
});

test("chiaveIdentificativo ignora i prefissi italiani (D.L., D.Lgs., L.) e le varianti final/definitivo", () => {
  assert.equal(chiaveIdentificativo("D.L. 177/2026", "italia"), chiaveIdentificativo("177/2026", "italia"));
  assert.equal(chiaveIdentificativo("DL 177/2026", "italia"), chiaveIdentificativo("d.l. 177/2026", "italia"));
  assert.equal(chiaveIdentificativo("D.Lgs. 125/2024", "italia"), chiaveIdentificativo("125/2024", "italia"));
  assert.equal(chiaveIdentificativo("L. 10/2020", "italia"), chiaveIdentificativo("10/2020", "italia"));
  assert.equal(chiaveIdentificativo("COM(2026) 590 definitivo", "ue"), chiaveIdentificativo("COM(2026) 590 final", "ue"));
  assert.equal(chiaveIdentificativo("COM(2026) 590 def.", "ue"), chiaveIdentificativo("COM(2026) 590", "ue"));
});

test("le varianti COM coincidono anche senza spazio prima del suffisso", () => {
  assert.equal(chiaveIdentificativo("COM(2026)590final", "ue"), chiaveIdentificativo("COM(2026) 590 definitivo", "ue"));
});

test("un numero uguale non collega un Atto UE a una legge italiana", () => {
  const citato = { identificativoUfficiale: "125/2024", titolo: "Atto UE", giurisdizione: "ue" } as const;
  assert.deepEqual(trovaAttoCitato(citato, [DLGS_125]), { esito: "assente" });
});

test("chiaveIdentificativo tiene distinti Atti diversi: Camera e Senato, Direttiva e Regolamento UE", () => {
  assert.notEqual(chiaveIdentificativo("A.C. 3133/2026", "italia"), chiaveIdentificativo("A.S. 3133/2026", "italia"));
  assert.notEqual(chiaveIdentificativo("A.C. 3133/2026", "italia"), chiaveIdentificativo("3133/2026", "italia"));
  assert.notEqual(chiaveIdentificativo("Direttiva (UE) 2022/2464", "ue"), chiaveIdentificativo("Regolamento (UE) 2022/2464", "ue"));
});

test("trovaAttoCitato riconosce lo stesso decreto-legge e la stessa proposta con identificativi scritti diversi", () => {
  const atti: AttoCatalogo[] = [
    { id: 71, titolo: "DL 177", identificativoUfficiale: "177/2026", giurisdizione: "italia", nonRilevante: false },
    { id: 81, titolo: "Proposta", identificativoUfficiale: "COM(2026) 590 final", giurisdizione: "ue", nonRilevante: false },
  ];
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: "D.L. 177/2026", titolo: "Altro titolo", giurisdizione: "italia" }, atti),
    { esito: "collegato", attoId: 71 },
  );
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: "COM(2026) 590 definitivo", titolo: "Altro", giurisdizione: "ue" }, atti),
    { esito: "collegato", attoId: 81 },
  );
});

test("trovaAttoCitato: la grafia identica a un Atto del catalogo vince anche se un altro ha la stessa chiave allargata", () => {
  const atti: AttoCatalogo[] = [
    { id: 1, titolo: "Uno", identificativoUfficiale: "D.L. 177/2026", giurisdizione: "italia", nonRilevante: false },
    { id: 2, titolo: "Due", identificativoUfficiale: "177/2026", giurisdizione: "italia", nonRilevante: false },
  ];
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: "D.L. 177/2026", titolo: "x", giurisdizione: "italia" }, atti),
    { esito: "collegato", attoId: 1 },
  );
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: "d.l.177/2026", titolo: "x", giurisdizione: "italia" }, atti),
    { esito: "collegato", attoId: 1 },
  );
  // Nessuna grafia identica: due Atti possibili, nel dubbio nessun collegamento.
  assert.deepEqual(
    trovaAttoCitato({ identificativoUfficiale: "DL 177/2026", titolo: "x", giurisdizione: "italia" }, atti),
    { esito: "ambiguo" },
  );
});

test("chiaveIdentificativo: il D.P.R. ha una numerazione sua e non si unisce a leggi e decreti; «n.» dopo il prefisso si ignora", () => {
  assert.notEqual(chiaveIdentificativo("D.P.R. 445/2000", "italia"), chiaveIdentificativo("L. 445/2000", "italia"));
  assert.equal(chiaveIdentificativo("D.Lgs. n. 125/2024", "italia"), chiaveIdentificativo("125/2024", "italia"));
  assert.equal(chiaveIdentificativo("Legge n. 10/2020", "italia"), chiaveIdentificativo("10/2020", "italia"));
});
