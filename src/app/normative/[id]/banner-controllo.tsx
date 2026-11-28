import { Check } from "lucide-react";
import { segnaAttoControllatoAzione } from "@/app/azioni-avviso";
import { PulsanteControllato } from "@/app/pulsante-controllato";
import type { NovitaMostrate } from "@/db/avviso-di-conferma";
import { descriviMotivi, type MotiviDiControllo } from "@/lib/avviso-di-conferma";

// Lo stesso «Segna come controllato» della home, sulla scheda: un'unica azione per Atto.
// Chiude solo ciò che il banner descrive (i cambi di Stato e le Notizie qui contati).
export function BannerControllo({ attoId, motivi }: { attoId: number; motivi: MotiviDiControllo }) {
  const mostrate: NovitaMostrate = {
    cambiDiStato: motivi.cambiDiStato.map((c) => c.id),
    notizie: motivi.notizie.map((n) => n.id),
  };
  async function segna() {
    "use server";
    return segnaAttoControllatoAzione(attoId, mostrate);
  }
  return (
    <div
      role="region"
      aria-labelledby="titolo-banner"
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-dashed border-primary bg-background/50 p-5"
    >
      <div className="max-w-3xl">
        <h2 id="titolo-banner" className="font-bold text-primary">
          {motivi.contenutiGenerati ? "Contenuti generati dall'agente, da confermare" : "Novità da controllare"}
        </h2>
        <p className="mt-1 text-sm">{descriviMotivi(motivi)}</p>
      </div>
      <PulsanteControllato azione={segna} etichetta="Segna come controllato" variante="default" icona={<Check aria-hidden className="size-4" />} />
    </div>
  );
}
