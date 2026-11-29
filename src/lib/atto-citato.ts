// Regola di deduplica degli Atti: riconosce nel catalogo un Atto citato
// dall'agente (in una Notizia, o in un nuovo Atto proposto). Il match deve
// essere certo: nel dubbio nessun collegamento.
// Vocabolario: vedi GLOSSARY.md

import type { GiurisdizioneAtto } from "./tipi-atto";

// Come l'agente cita un Atto.
export type AttoCitato = {
  identificativoUfficiale: string | null;
  titolo: string;
  giurisdizione: GiurisdizioneAtto | null;
};

// Gli Atti del catalogo, con quanto serve al confronto.
export type AttoCatalogo = {
  id: number;
  titolo: string;
  identificativoUfficiale: string | null;
  giurisdizione: GiurisdizioneAtto;
  nonRilevante: boolean;
};

export type EsitoAttoCitato =
  | { esito: "collegato"; attoId: number }
  // Riconosciuto, ma una persona lo ha escluso: non si collega.
  | { esito: "non_rilevante"; attoId: number }
  | { esito: "assente" }
  // Più Atti possibili: nessun collegamento.
  | { esito: "ambiguo" };

// Prefissi di leggi, decreti-legge e decreti legislativi: numero e anno sono
// progressivi nell'anno per tutti e tre, quindi «D.L. 177/2026» e «177/2026»
// sono lo stesso Atto. Non si tolgono «D.P.R.» (serie di numeri a parte),
// «A.C.» e «A.S.» (Camera e Senato numerano per conto loro) né «Direttiva» e
// «Regolamento» (stesso numero UE, Atti diversi). Dopo il prefisso si ignora
// un eventuale «n.».
const PREFISSO_ITALIANO =
  /^(?:DECRETO-*LEGISLATIVO|DECRETO-*LEGGE|LEGGE|D\.?LGS\.?|D\.?L\.?|L\.?)(?:N(?:R|UMERO)?\.?)?(?=[0-9])/;
// Solo i numeri COM hanno queste varianti. Vedi anche la funzione SQL omonima.
const PROPOSTA_COM = /^COM\([0-9]{4}\)[0-9]+/;
const SUFFISSO_PROPOSTA = /(?:FINAL|DEFINITIVO|DEF\.?)$/;

// Grafia esatta: solo spazi e maiuscole, come l'indice del DB.
function chiaveEsatta(identificativo: string): string {
  return identificativo.replace(/\s+/g, "").toUpperCase();
}

// Stesse regole dell'indice univoco in Postgres, all'interno di una Giurisdizione.
export function chiaveIdentificativo(identificativo: string, giurisdizione: GiurisdizioneAtto): string {
  const esatta = chiaveEsatta(identificativo);
  if (giurisdizione === "italia") return esatta.replace(PREFISSO_ITALIANO, "");
  return PROPOSTA_COM.test(esatta) ? esatta.replace(SUFFISSO_PROPOSTA, "") : esatta;
}

export function chiaveAtto(identificativo: string, giurisdizione: GiurisdizioneAtto): string {
  return `${giurisdizione}:${chiaveIdentificativo(identificativo, giurisdizione)}`;
}

// Solo lettere e cifre, minuscole e senza accenti: spazi e punteggiatura non
// contano, così "D.Lgs.", "D. Lgs." e "Dlgs" coincidono.
// "Direttiva (UE) 2022/2464 – CSRD" → "direttivaue20222464csrd".
export function chiaveTitoloAtto(titolo: string): string {
  return titolo
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function esitoPer(trovati: readonly AttoCatalogo[]): EsitoAttoCitato {
  if (trovati.length === 0) return { esito: "assente" };
  if (trovati.length > 1) return { esito: "ambiguo" };
  const [atto] = trovati;
  return atto.nonRilevante
    ? { esito: "non_rilevante", attoId: atto.id }
    : { esito: "collegato", attoId: atto.id };
}

// Prima l'identificativo ufficiale, poi titolo normalizzato più Giurisdizione.
// Se l'agente indica un identificativo che il catalogo non ha, il titolo può
// riconoscere solo un Atto senza identificativo: uno con un identificativo
// diverso è un altro Atto.
export function trovaAttoCitato(citato: AttoCitato, atti: readonly AttoCatalogo[]): EsitoAttoCitato {
  const identificativo = citato.identificativoUfficiale?.trim();
  if (identificativo) {
    // Prima la grafia esatta: un Atto del catalogo scritto come la citazione
    // vince sempre, anche se un altro ha la stessa chiave allargata.
    const esatta = chiaveEsatta(identificativo);
    const giurisdizione = citato.giurisdizione ?? (PREFISSO_ITALIANO.test(esatta) ? "italia" : PROPOSTA_COM.test(esatta) ? "ue" : null);
    const compatibili = atti.filter((a) => giurisdizione === null || giurisdizione === a.giurisdizione);
    const identici = compatibili.filter(
      (a) => a.identificativoUfficiale !== null && chiaveEsatta(a.identificativoUfficiale) === esatta,
    );
    if (identici.length > 0) return esitoPer(identici);

    const trovati = compatibili.filter(
      (a) => giurisdizione !== null && a.identificativoUfficiale !== null &&
        chiaveIdentificativo(a.identificativoUfficiale, giurisdizione) === chiaveIdentificativo(identificativo, giurisdizione),
    );
    if (trovati.length > 0) return esitoPer(trovati);
  }

  const titolo = chiaveTitoloAtto(citato.titolo);
  if (!titolo || citato.giurisdizione === null) return { esito: "assente" };
  return esitoPer(
    atti.filter(
      (a) =>
        a.giurisdizione === citato.giurisdizione &&
        chiaveTitoloAtto(a.titolo) === titolo &&
        (!identificativo || a.identificativoUfficiale === null),
    ),
  );
}
