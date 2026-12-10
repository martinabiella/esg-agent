"use client";

import { useActionState } from "react";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ripristinaAttoAzione } from "./azioni";

export function RipristinaAtto({ id, titolo }: { id: number; titolo: string }) {
  const [stato, esegui, inCorso] = useActionState(ripristinaAttoAzione, undefined);
  return (
    <form action={esegui} className="flex flex-col items-end gap-1">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="outline" size="sm" disabled={inCorso} aria-label={`Ripristina ${titolo}`}>
        <Undo2 aria-hidden className="size-4" />
        {inCorso ? "Ripristino…" : "Ripristina"}
      </Button>
      {stato?.errore && (
        <p role="alert" className="text-xs text-destructive">
          {stato.errore}
        </p>
      )}
    </form>
  );
}
