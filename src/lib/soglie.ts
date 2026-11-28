// Le Soglie sono salvate come JSON libero (criteriSoglie): la forma non è
// ancora fissata, quindi la scheda le mostra in modo leggibile e tollerante.
function testo(valore: unknown): string {
  if (Array.isArray(valore)) return valore.map(testo).join(", ");
  if (valore !== null && typeof valore === "object") return righeOggetto(valore).join(", ");
  return String(valore);
}

function righeOggetto(o: object): string[] {
  return Object.entries(o).map(([k, v]) => `${k.replaceAll("_", " ")}: ${testo(v)}`);
}

function righeSogliaStrutturata(soglia: unknown): string {
  if (soglia === null || typeof soglia !== "object" || Array.isArray(soglia)) return testo(soglia);
  const s = soglia as Record<string, unknown>;
  const campo = typeof s.campo === "string" ? s.campo : "campo non indicato";
  const parti: string[] = [];
  if (s.minimo != null) parti.push(`minimo ${testo(s.minimo)}`);
  if (s.massimo != null) parti.push(`massimo ${testo(s.massimo)}`);
  if (s.paesi != null) parti.push(`tra ${testo(s.paesi)}`);
  return parti.length > 0 ? `${campo}: ${parti.join(", ")}` : righeOggetto(s).join(", ");
}

export function righeSoglie(valore: unknown): string[] {
  // Forma calcolabile: { minimoSoglie?, soglie: [...] } (vedi applicabilita.ts e atto.ts)
  if (valore !== null && typeof valore === "object" && !Array.isArray(valore)) {
    const v = valore as { soglie?: unknown; minimoSoglie?: unknown };
    if (Array.isArray(v.soglie)) {
      const righe = v.soglie.map(righeSogliaStrutturata);
      if (typeof v.minimoSoglie === "number" && righe.length > 0) {
        righe.push(`Da rispettare: ${v.minimoSoglie} su ${righe.length}`);
      }
      return righe;
    }
  }
  if (Array.isArray(valore)) {
    return valore.map((v) =>
      v !== null && typeof v === "object" && !Array.isArray(v)
        ? righeOggetto(v).join(", ")
        : testo(v),
    );
  }
  if (valore !== null && typeof valore === "object") return righeOggetto(valore);
  return [];
}

export type RiepilogoSoglie = {
  // Una per Soglia: «Dipendenti» / «minimo 50» (la parte prima dei due punti è l'etichetta).
  chip: { etichetta: string; valore: string }[];
  // «tutte» o «almeno 2 su 3»: quante Soglie vanno rispettate; null se non si sa.
  regola: string | null;
};

// Le Soglie come chip leggibili. Una forma sconosciuta non perde informazione: ogni riga
// diventa un chip senza etichetta.
export function riepilogoSoglie(valore: unknown): RiepilogoSoglie {
  const righe = righeSoglie(valore);
  const v = valore !== null && typeof valore === "object" && !Array.isArray(valore) ? (valore as { soglie?: unknown; minimoSoglie?: unknown }) : null;
  const strutturata = v !== null && Array.isArray(v.soglie);
  const soglie = strutturata ? righe.filter((r) => !r.startsWith("Da rispettare: ")) : righe;
  const chip = soglie.map((riga) => {
    const i = riga.indexOf(": ");
    const etichetta = i === -1 ? "" : riga.slice(0, i);
    const grezzo = i === -1 ? riga : riga.slice(i + 2);
    const euro = /fatturato/i.test(etichetta);
    return {
      etichetta: etichetta ? etichetta[0].toUpperCase() + etichetta.slice(1) : "",
      valore: euro ? `${numeriLeggibili(grezzo)} €` : numeriLeggibili(grezzo),
    };
  });
  let regola: string | null = null;
  if (strutturata && chip.length > 0) {
    const minimo = typeof v!.minimoSoglie === "number" ? v!.minimoSoglie : chip.length;
    regola = minimo >= chip.length ? "tutte" : `almeno ${minimo} su ${chip.length}`;
  }
  return { chip, regola };
}

// «50000000» diventa «50.000.000»: solo i numeri interi lunghi, il resto del testo non cambia.
function numeriLeggibili(testo: string): string {
  return testo.replace(/\d{4,}/g, (n) => Number(n).toLocaleString("it-IT"));
}
