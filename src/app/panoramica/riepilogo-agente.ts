import type { UltimaEsecuzione } from "@/lib/esecuzione";
import { esitoEsecuzione } from "@/lib/esecuzione";
import { dataEsteso, prossimaEsecuzione } from "@/lib/panoramica";
import type { RiepilogoAgente } from "./riquadro-agente";

// Il riepilogo dell'ultima Esecuzione per il riquadro dell'agente (home e pagina Fonti).
export function riepilogoAgente(ultima: UltimaEsecuzione | null, adesso: Date): RiepilogoAgente | null {
  if (!ultima) return null;
  return {
    esito: esitoEsecuzione(ultima, adesso),
    notizie: ultima.ricerche.reduce((n, r) => n + r.notizieCreate, 0),
    attiNuovi: ultima.ricerche.reduce((n, r) => n + r.attiCreati, 0),
    fonti: ultima.ricerche.map((r) => r.esito === "completata"),
    prossima: dataEsteso(prossimaEsecuzione(adesso)),
  };
}
