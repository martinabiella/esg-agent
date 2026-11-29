import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  conteggiPerTema,
  costruisciCard,
  etichettaPeriodo,
  dataCompleta,
  dataEsteso,
  faseStato,
  giornoMese,
  prossimaEsecuzione,
  intervalloPeriodo,
  ordinaCard,
  periodoDaParams,
  sigla,
  sottotitoloPanoramica,
  titoloPanoramica,
  type RigheNovita,
} from "./panoramica";

const vuote: RigheNovita = { nuoviAtti: [], cambiDiStato: [], notizie: [] };

describe("periodo", () => {
  it("il default è l'ultima visita", () => {
    assert.equal(periodoDaParams(undefined), "visita");
    assert.equal(periodoDaParams("boh"), "visita");
    assert.equal(periodoDaParams("mese"), "mese");
    assert.equal(periodoDaParams("settimana"), "settimana");
  });

  it("la settimana va da lunedì a domenica", () => {
    // 28/11/2026 è un sabato.
    const i = intervalloPeriodo("settimana", new Date("2026-11-28T10:00:00Z"));
    assert.deepEqual(i, { da: "2026-11-23", a: "2026-11-29" });
    assert.equal(etichettaPeriodo("settimana", i), "Settimana dal 23 al 29 novembre 2026");
  });

  it("di domenica resta la stessa settimana, di lunedì ne comincia un'altra", () => {
    assert.deepEqual(intervalloPeriodo("settimana", new Date("2026-11-29T12:00:00Z")), {
      da: "2026-11-23",
      a: "2026-11-29",
    });
    assert.deepEqual(intervalloPeriodo("settimana", new Date("2026-11-30T12:00:00Z")), {
      da: "2026-11-30",
      a: "2026-12-06",
    });
  });

  it("la settimana può attraversare due mesi", () => {
    const i = intervalloPeriodo("settimana", new Date("2026-12-02T12:00:00Z"));
    assert.equal(etichettaPeriodo("settimana", i), "Settimana dal 30 novembre al 6 dicembre 2026");
  });

  it("il mese è quello di calendario", () => {
    const i = intervalloPeriodo("mese", new Date("2026-02-10T12:00:00Z"));
    assert.deepEqual(i, { da: "2026-02-01", a: "2026-02-28" });
    assert.equal(etichettaPeriodo("mese", i), "Febbraio 2026");
  });

  it("usa l'ultima visita come inizio del periodo", () => {
    const i = intervalloPeriodo("visita", new Date("2026-11-28T10:00:00Z"), new Date("2026-11-20T09:00:00Z"));
    assert.deepEqual(i, { da: "2026-11-20", a: "2026-11-28" });
  });

  it("alla prima visita usa gli ultimi 30 giorni", () => {
    const i = intervalloPeriodo("visita", new Date("2026-11-28T10:00:00Z"));
    assert.deepEqual(i, { da: "2026-10-29", a: "2026-11-28" });
  });

  it("usa il fuso italiano: l'1 dicembre alle 00:30 a Roma è già dicembre", () => {
    assert.deepEqual(intervalloPeriodo("mese", new Date("2026-11-30T23:30:00Z")), {
      da: "2026-12-01",
      a: "2026-12-31",
    });
  });
});

describe("faseStato", () => {
  it("numera le quattro fasi", () => {
    assert.equal(faseStato("proposta"), 1);
    assert.equal(faseStato("in_discussione"), 2);
    assert.equal(faseStato("approvato"), 3);
    assert.equal(faseStato("in_vigore"), 4);
  });
  it("un Atto modificato è in vigore, uno abrogato non ha fase", () => {
    assert.equal(faseStato("modificato"), 4);
    assert.equal(faseStato("abrogato"), null);
  });
});

describe("costruisciCard", () => {
  it("una novità senza motivi di controllo non ha l'azione", () => {
    const card = costruisciCard(
      {
        ...vuote,
        cambiDiStato: [{ id: 1, attoId: 5, titolo: "CBAM", stato: "in_vigore", data: "2026-11-18", visto: true }],
      },
      { atti: [] },
    );
    assert.equal(card.length, 1);
    assert.equal(card[0].daControllare, false);
    assert.deepEqual(card[0].mostrate, { cambiDiStato: [], notizie: [] });
  });

  it("un Atto con più motivi è una sola card con tutti i motivi", () => {
    const card = costruisciCard(
      {
        nuoviAtti: [{ attoId: 5, titolo: "Omnibus", creatoIl: "2026-11-24T08:00:00.000Z", daAgente: true }],
        cambiDiStato: [{ id: 1, attoId: 5, titolo: "Omnibus", stato: "approvato", data: "2026-11-20", visto: false }],
        notizie: [
          {
            notiziaId: 9,
            notiziaTitolo: "Articolo",
            fonte: "Testata",
            creataIl: "2026-11-25T08:00:00.000Z",
            attoId: 5,
            attoTitolo: "Omnibus",
            daControllare: true,
            controllata: false,
          },
        ],
      },
      {
        atti: [
          {
            attoId: 5,
            titolo: "Omnibus",
            contenutiGenerati: true,
            senzaSettori: false,
            cambiDiStato: [{ id: 1, stato: "approvato", data: "2026-11-20" }],
            notizie: [{ id: 9, titolo: "Articolo" }],
            ultimoMovimento: "2026-11-25",
          },
        ],
      },
    );
    assert.equal(card.length, 1);
    const [c] = card;
    assert.equal(c.nuovo, true);
    assert.equal(c.daConfermare, true);
    assert.equal(c.cambiDiStato.length, 1, "il cambio di Stato in comune non si duplica");
    assert.equal(c.notizie.length, 1, "la Notizia in comune non si duplica");
    assert.equal(c.notizie[0].fonte, "Testata");
    assert.equal(c.ultimoMovimento, "2026-11-25");
    assert.deepEqual(c.mostrate, { cambiDiStato: [1], notizie: [9] });
  });

  it("una Notizia già controllata non compare più, e senza altri motivi nemmeno l'Atto", () => {
    const card = costruisciCard(
      {
        ...vuote,
        notizie: [
          {
            notiziaId: 9,
            notiziaTitolo: "Articolo",
            fonte: "Testata",
            creataIl: "2026-11-25T08:00:00.000Z",
            attoId: 5,
            attoTitolo: "Omnibus",
            daControllare: false,
            controllata: true,
          },
        ],
      },
      { atti: [] },
    );
    assert.equal(card.length, 0);
  });

  it("un cambio di Stato già visto non rientra tra i controlli", () => {
    const [c] = costruisciCard(
      {
        ...vuote,
        cambiDiStato: [{ id: 2, attoId: 6, titolo: "X", stato: "in_vigore", data: "2026-11-24", visto: true }],
      },
      { atti: [] },
    );
    assert.deepEqual(c.mostrate.cambiDiStato, []);
  });

  it("un Atto da controllare fuori dal periodo compare comunque", () => {
    const card = costruisciCard(vuote, {
      atti: [
        {
          attoId: 7,
          titolo: "Vecchio",
          contenutiGenerati: true,
          senzaSettori: false,
          cambiDiStato: [],
          notizie: [],
          ultimoMovimento: "2026-10-01",
        },
      ],
    });
    assert.equal(card.length, 1);
    assert.equal(card[0].daControllare, true);
    assert.equal(card[0].nuovo, false);
  });
});

it("un Atto inserito a mano non è un Nuovo Atto", () => {
  const [card] = costruisciCard(
    { ...vuote, nuoviAtti: [{ attoId: 1, titolo: "Manuale", creatoIl: "2026-11-20T00:00:00.000Z", daAgente: false }] },
    { atti: [] },
  );
  assert.equal(card.nuovo, false);
});

it("un Atto senza Settori resta da controllare senza confondere i contenuti", () => {
  const [card] = costruisciCard(vuote, {
    atti: [{ attoId: 1, titolo: "Da classificare", contenutiGenerati: false, senzaSettori: true, cambiDiStato: [], notizie: [], ultimoMovimento: "2026-11-20" }],
  });
  assert.equal(card.senzaSettori, true);
  assert.equal(card.daConfermare, false);
  assert.equal(card.daControllare, true);
});

describe("ordinaCard", () => {
  it("prima chi tocca più Clienti, poi il movimento più recente", () => {
    const base = { titolo: "", nuovo: false, daConfermare: false, senzaSettori: false, cambiDiStato: [], notizie: [], daControllare: false, mostrate: { cambiDiStato: [], notizie: [] } };
    const card = [
      { ...base, attoId: 1, ultimoMovimento: "2026-11-20" },
      { ...base, attoId: 2, ultimoMovimento: "2026-11-25" },
      { ...base, attoId: 3, ultimoMovimento: "2026-11-01" },
    ];
    const ordinate = ordinaCard(
      card,
      new Map([
        [1, { applicabili: 5, daVerificare: 0 }],
        [2, { applicabili: 2, daVerificare: 0 }],
        [3, { applicabili: 5, daVerificare: 1 }],
      ]),
    );
    assert.deepEqual(ordinate.map((c) => c.attoId), [3, 1, 2]);
  });
});

describe("conteggiPerTema", () => {
  const temi = [
    { id: 1, nome: "Rendicontazione" },
    { id: 2, nome: "Clima" },
    { id: 3, nome: "Economia circolare" },
  ];
  it("conta per Atto, ordina per conteggio e tiene i Temi vuoti", () => {
    const r = conteggiPerTema(
      temi,
      new Map([
        [10, [1, 2]],
        [11, [1]],
      ]),
      [10, 11, 12],
    );
    assert.deepEqual(
      r.map((t) => [t.nome, t.conteggio]),
      [
        ["Tutti i Temi", 3],
        ["Rendicontazione", 2],
        ["Clima", 1],
        ["Economia circolare", 0],
      ],
    );
  });
});

describe("testi", () => {
  it("titolo e sottotitolo", () => {
    assert.equal(titoloPanoramica(0, 0), "Nessuna novità");
    assert.equal(titoloPanoramica(1, 1), "1 novità tocca 1 Cliente");
    assert.equal(titoloPanoramica(4, 6), "4 novità toccano 6 Clienti");
    assert.equal(titoloPanoramica(3, 0), "3 novità");
    assert.equal(sottotitoloPanoramica(0), "Non c'è nulla da controllare.");
    assert.equal(sottotitoloPanoramica(1), "Ne resta 1 da controllare.");
    assert.equal(sottotitoloPanoramica(4), "Ne restano 4 da controllare.");
  });

  it("sigla dei Clienti", () => {
    assert.equal(sigla("Alfa Energia S.p.A."), "AE");
    assert.equal(sigla("Omega"), "OM");
    assert.equal(sigla("  "), "");
  });
});

describe("date", () => {
  it("formati brevi", () => {
    assert.equal(giornoMese("2026-11-20"), "20/11");
    assert.equal(giornoMese("2026-11-20T08:00:00.000Z"), "20/11");
    assert.equal(dataCompleta("2026-11-20"), "20/11/2026");
  });

  it("la prossima Esecuzione è il lunedì successivo", () => {
    assert.equal(prossimaEsecuzione(new Date("2026-11-28T10:00:00Z")), "2026-11-30");
    assert.equal(dataEsteso("2026-11-30"), "lunedì 30 novembre");
  });

  it("di lunedì prima delle 05:00 UTC è oggi, dopo è tra una settimana", () => {
    assert.equal(prossimaEsecuzione(new Date("2026-11-30T04:00:00Z")), "2026-11-30");
    assert.equal(prossimaEsecuzione(new Date("2026-11-30T06:00:00Z")), "2026-12-07");
  });
});
