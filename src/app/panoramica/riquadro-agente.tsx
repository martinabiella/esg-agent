"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import type { EsitoEsecuzione } from "@/lib/esecuzione";
import { etichettaEsitoEsecuzione } from "@/lib/etichette";
import { type StatoAvvio, avviaEsecuzioneAzione } from "../fonti/azioni";

const INTERVALLO_AGGIORNAMENTO_MS = 10_000;

// Fuso fisso: server e browser producono la stessa stringa.
const formatoDataOra = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

export type RiepilogoAgente = {
  esito: EsitoEsecuzione;
  notizie: number;
  attiNuovi: number;
  // Una voce per Fonte controllata nell'ultima Esecuzione: true = controllata.
  fonti: boolean[];
  prossima: string;
};

function avviso(stato: NonNullable<StatoAvvio>): string {
  switch (stato.esito) {
    case "avviata":
      return stato.fallite > 0
        ? "Esecuzione avviata, ma alcune Ricerche non sono partite."
        : "Esecuzione avviata: i risultati arrivano in pochi minuti.";
    case "gia_in_corso":
      return `C'è già un'Esecuzione in corso, avviata il ${formatoDataOra.format(stato.inCorsoDal)}.`;
    case "nessuna_fonte":
      return "Non ci sono Fonti né Temi da controllare: aggiungi una Fonte o monitora un Tema.";
    case "errore":
      return stato.messaggio;
  }
}

// L'esito dell'ultima Esecuzione dell'agente e il pulsante «Avvia ricerca ora», come nella
// pagina Fonti. L'esito arriva dal webhook, fuori dalla pagina: finché è in corso la ricarico io.
// inCorso: c'è un'Esecuzione in corso (anche di soli Temi, che il riepilogo della
// pagina Fonti non mostra); se manca, si ricava dal riepilogo.
export function RiquadroAgente({ riepilogo, inCorso: inCorsoGlobale }: { riepilogo: RiepilogoAgente | null; inCorso?: boolean }) {
  const [stato, avvia, inAvvio] = useActionState(avviaEsecuzioneAzione, undefined);
  const router = useRouter();
  const inCorso = inCorsoGlobale ?? riepilogo?.esito.stato === "in_corso";

  useEffect(() => {
    if (!inCorso) return;
    const timer = setInterval(() => router.refresh(), INTERVALLO_AGGIORNAMENTO_MS);
    return () => clearInterval(timer);
  }, [inCorso, router]);

  const conAvvisi = riepilogo?.esito.stato === "fonti_non_leggibili";
  const controllate = riepilogo?.fonti.filter(Boolean).length ?? 0;

  return (
    <section aria-labelledby="titolo-agente" className="rounded-3xl bg-primary p-6 text-primary-foreground">
      <div className="flex items-start justify-between gap-3">
        <h2 id="titolo-agente" className="font-bold">Ricerca dell&apos;agente</h2>
        {riepilogo && (
          <span
            className={
              conAvvisi
                ? "rounded-full bg-arancio px-3 py-1 text-[11px] font-bold tracking-wide text-foreground uppercase"
                : "rounded-full bg-background px-3 py-1 text-[11px] font-bold tracking-wide text-primary uppercase"
            }
          >
            {conAvvisi ? "Completata con avvisi" : etichettaEsitoEsecuzione[riepilogo.esito.stato]}
          </span>
        )}
      </div>

      {riepilogo ? (
        <>
          <p className="mt-3 text-sm">
            {formatoDataOra.format(riepilogo.esito.avviataIl)}. Prossima: {riepilogo.prossima}.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-2">
            <div>
              <dd className="text-3xl leading-none font-bold">{riepilogo.notizie}</dd>
              <dt className="mt-1 text-sm">{riepilogo.notizie === 1 ? "notizia" : "notizie"}</dt>
            </div>
            <div>
              <dd className="text-3xl leading-none font-bold">{riepilogo.attiNuovi}</dd>
              <dt className="mt-1 text-sm">{riepilogo.attiNuovi === 1 ? "Atto nuovo" : "Atti nuovi"}</dt>
            </div>
          </dl>
          <div
            role="img"
            aria-label={`${controllate} Fonti su ${riepilogo.fonti.length} controllate`}
            className="mt-4 flex gap-1"
          >
            {riepilogo.fonti.map((ok, i) => (
              <span key={i} className={ok ? "h-1.5 flex-1 rounded-full bg-background" : "h-1.5 flex-1 rounded-full bg-arancio"} />
            ))}
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-sm">
            {conAvvisi && <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />}
            <span>{riepilogo.esito.descrizione}</span>
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm">Nessuna Ricerca finora. Le Ricerche partono ogni lunedì mattina.</p>
      )}

      <form action={avvia} className="mt-4">
        <Button
          type="submit"
          variant="outline"
          disabled={inAvvio || inCorso}
          className="rounded-full border-primary-foreground bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
        >
          {(inAvvio || inCorso) && <Spinner />}
          {inAvvio ? "Avvio in corso…" : inCorso ? "Ricerca in corso" : "Avvia ricerca ora"}
        </Button>
      </form>
      {stato && (
        <p role="status" className="mt-3 text-sm">
          {avviso(stato)}
        </p>
      )}
    </section>
  );
}
