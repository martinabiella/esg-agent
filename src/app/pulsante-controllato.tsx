"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { StatoControllo } from "./azioni-avviso";

// Un pulsante che esegue una delle azioni «segna come controllato» dell'Avviso di conferma.
export function PulsanteControllato({
  azione,
  id,
  etichetta,
  variante = "outline",
  icona,
}: {
  azione: (stato: StatoControllo, formData: FormData) => Promise<StatoControllo>;
  id?: number;
  etichetta: string;
  variante?: "default" | "outline";
  icona?: React.ReactNode;
}) {
  const [stato, esegui, inCorso] = useActionState(azione, undefined);
  return (
    <form action={esegui} className="flex flex-col items-end gap-1">
      {id !== undefined && <input type="hidden" name="id" value={id} />}
      <Button type="submit" variant={variante} size="sm" disabled={inCorso}>
        {inCorso ? "Salvo…" : (<>{icona}{etichetta}</>)}
      </Button>
      {stato?.errore && (
        <p role="alert" className="text-xs text-destructive">
          {stato.errore}
        </p>
      )}
    </form>
  );
}
