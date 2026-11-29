// Vocabolario: vedi GLOSSARY.md (Avviso di conferma, Controllato, Novità)
//
// Logica pura dell'Avviso di conferma: raggruppa per Atto i motivi per cui
// una persona deve controllare qualcosa. Le righe arrivano da src/db/avviso-di-conferma.ts.

export type RigheAvviso = {
  // Atti dell'agente da confermare o a cui manca un Settore.
  attiDaConfermare: { attoId: number; titolo: string; aggiornatoIl: string; contenutiGenerati: boolean; senzaSettori: boolean }[];
  // Cambi di Stato rilevati dall'agente e non ancora visti.
  cambiDiStato: { id: number; attoId: number; titolo: string; stato: string; data: string }[];
  // Notizie che segnalano una novità, per ogni Atto collegato non ancora controllato.
  notizieSuAtti: { notiziaId: number; notiziaTitolo: string; notiziaCreataIl: string; attoId: number; attoTitolo: string }[];
  // Notizie che segnalano una novità senza Atti collegati, non ancora controllate.
  notizieSenzaAtto: { id: number; titolo: string }[];
};

export type VoceAtto = {
  attoId: number;
  titolo: string;
  contenutiGenerati: boolean;
  // Nessun Settore e non «tutti i Settori»: non compare in nessuna scheda Settore.
  senzaSettori: boolean;
  cambiDiStato: { id: number; stato: string; data: string }[];
  notizie: { id: number; titolo: string }[];
  // Data (AAAA-MM-GG) dell'ultimo fatto che ha messo l'Atto nell'Avviso.
  ultimoMovimento: string;
};

export type VoceNotizia = { id: number; titolo: string };

export type Avviso = { atti: VoceAtto[]; notizie: VoceNotizia[] };

export function costruisciAvviso(righe: RigheAvviso): Avviso {
  const perAtto = new Map<number, VoceAtto>();
  const voce = (attoId: number, titolo: string): VoceAtto => {
    let v = perAtto.get(attoId);
    if (!v) {
      v = { attoId, titolo, contenutiGenerati: false, senzaSettori: false, cambiDiStato: [], notizie: [], ultimoMovimento: "" };
      perAtto.set(attoId, v);
    }
    return v;
  };
  const movimento = (v: VoceAtto, data: string) => {
    if (data > v.ultimoMovimento) v.ultimoMovimento = data;
  };

  for (const a of righe.attiDaConfermare) {
    const v = voce(a.attoId, a.titolo);
    v.contenutiGenerati = a.contenutiGenerati;
    v.senzaSettori = a.senzaSettori;
    movimento(v, a.aggiornatoIl.slice(0, 10));
  }
  for (const c of righe.cambiDiStato) {
    const v = voce(c.attoId, c.titolo);
    v.cambiDiStato.push({ id: c.id, stato: c.stato, data: c.data });
    movimento(v, c.data);
  }
  for (const n of righe.notizieSuAtti) {
    const v = voce(n.attoId, n.attoTitolo);
    v.notizie.push({ id: n.notiziaId, titolo: n.notiziaTitolo });
    movimento(v, n.notiziaCreataIl.slice(0, 10));
  }

  return {
    atti: [...perAtto.values()],
    notizie: righe.notizieSenzaAtto.map((n) => ({ id: n.id, titolo: n.titolo })),
  };
}

export type ImpattoClienti = { applicabili: number; daVerificare: number };

// Più Clienti toccati prima: conta l'esito applicabile, poi il da verificare;
// a parità i movimenti più recenti. Un Atto senza impatto noto vale zero.
export function ordinaPerImpatto(
  voci: readonly VoceAtto[],
  impatto: ReadonlyMap<number, ImpattoClienti>,
): VoceAtto[] {
  const impattoDi = (v: VoceAtto) => impatto.get(v.attoId) ?? { applicabili: 0, daVerificare: 0 };
  return [...voci].sort(
    (a, b) =>
      impattoDi(b).applicabili - impattoDi(a).applicabili ||
      impattoDi(b).daVerificare - impattoDi(a).daVerificare ||
      b.ultimoMovimento.localeCompare(a.ultimoMovimento) ||
      a.attoId - b.attoId,
  );
}

// Titolo del riquadro; null quando non c'è nulla da controllare (il riquadro non compare).
export function titoloAvviso(nAtti: number, nNotizie: number): string | null {
  const parti = [
    nAtti > 0 ? `${nAtti} ${nAtti === 1 ? "Atto" : "Atti"}` : null,
    nNotizie > 0 ? `${nNotizie} ${nNotizie === 1 ? "Notizia" : "Notizie"}` : null,
  ].filter((p) => p !== null);
  return parti.length > 0 ? `${parti.join(" e ")} da controllare` : null;
}

const GIORNI_NOTIZIE_NELL_AVVISO = 30;

// Una Notizia più vecchia di 30 giorni non entra nell'Avviso: se in tutto quel
// tempo nessuno ha aperto la piattaforma, non è più una novità. Il limite si
// applica alla data in cui l'agente l'ha trovata (creato_il), non a quella di pubblicazione.
export function limiteNotizieAvviso(adesso: Date): Date {
  return new Date(adesso.getTime() - GIORNI_NOTIZIE_NELL_AVVISO * 24 * 60 * 60 * 1000);
}

// ---- Motivi di controllo di un singolo Atto (scheda dell'Atto) ----
// Stesse regole dell'Avviso di conferma, applicate a un Atto solo: così il banner della
// scheda e la card della home non si contraddicono.

export type MotiviDiControllo = {
  contenutiGenerati: boolean;
  cambiDiStato: { id: number; data: string }[];
  notizie: { id: number }[];
};

export function motiviDiControllo(
  atto: {
    nonRilevante: boolean;
    provenienzaContenuti: string;
    criteriConfermati: boolean;
    storico: { id: number; data: string; provenienza: string; vistoIl: Date | null }[];
    notizie: { id: number; segnalaNovita: boolean; controllataIl: Date | null; creataIl: Date }[];
  },
  adesso: Date,
): MotiviDiControllo | null {
  if (atto.nonRilevante) return null;
  const recenti = limiteNotizieAvviso(adesso);
  const motivi: MotiviDiControllo = {
    contenutiGenerati: atto.provenienzaContenuti === "agente" && !atto.criteriConfermati,
    cambiDiStato: atto.storico
      .filter((s) => s.provenienza === "agente" && s.vistoIl === null)
      .map((s) => ({ id: s.id, data: s.data })),
    notizie: atto.notizie
      .filter((n) => n.segnalaNovita && n.controllataIl === null && n.creataIl >= recenti)
      .map((n) => ({ id: n.id })),
  };
  return motivi.contenutiGenerati || motivi.cambiDiStato.length > 0 || motivi.notizie.length > 0 ? motivi : null;
}

const dataIt = (iso: string) => iso.split("-").reverse().join("/");

// La frase del banner: cosa c'è da controllare, in parole.
export function descriviMotivi(m: MotiviDiControllo): string {
  const frasi: string[] = [];
  if (m.contenutiGenerati) {
    frasi.push("Riepilogo, Criteri di applicabilità, Settori e Temi vengono dall'agente.");
  }
  const altri: string[] = [];
  if (m.cambiDiStato.length > 0) {
    const ultimo = [...m.cambiDiStato].sort((a, b) => b.data.localeCompare(a.data))[0];
    altri.push(
      m.cambiDiStato.length === 1
        ? `un cambio di Stato rilevato il ${dataIt(ultimo.data)}`
        : `${m.cambiDiStato.length} cambi di Stato rilevati (l'ultimo il ${dataIt(ultimo.data)})`,
    );
  }
  if (m.notizie.length > 0) {
    altri.push(m.notizie.length === 1 ? "una notizia nuova collegata" : `${m.notizie.length} notizie nuove collegate`);
  }
  if (altri.length > 0) {
    // Il verbo concorda con il primo elemento dell'elenco: «C'è un cambio di Stato e 2 notizie».
    const singolo = (m.cambiDiStato.length > 0 ? m.cambiDiStato.length : m.notizie.length) === 1;
    const verbo = singolo ? "C'è" : "Ci sono";
    frasi.push(`${verbo}${m.contenutiGenerati ? " anche" : ""} ${altri.join(" e ")}.`);
  }
  if (m.contenutiGenerati) frasi.push("Finché non confermi, l'esito sui Clienti è provvisorio.");
  return frasi.join(" ");
}
