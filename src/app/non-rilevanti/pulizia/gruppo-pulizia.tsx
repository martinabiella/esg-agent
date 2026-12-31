"use client";

import { useActionState, useId, useState } from "react";
import Link from "next/link";
import { Ban } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { segnaNonRilevantiAzione } from "./azioni";

export type AttoProposto = {
  id: number;
  titolo: string;
  temi: { nome: string; monitorato: boolean }[];
  notizie: { id: number; titolo: string }[];
};

export function GruppoPulizia({
  titolo,
  descrizione,
  atti,
}: {
  titolo: string;
  descrizione: string;
  atti: AttoProposto[];
}) {
  const idTitolo = useId();
  const [sceltiGrezzi, setScelti] = useState<Set<number>>(new Set());
  // Gli Atti già segnati (da qui o da un altro gruppo) escono dall'elenco: non restano scelti.
  const scelti = new Set(atti.filter((a) => sceltiGrezzi.has(a.id)).map((a) => a.id));
  const [stato, esegui, inCorso] = useActionState(segnaNonRilevantiAzione, undefined);
  const tutti = atti.length > 0 && scelti.size === atti.length;
  const impostaScelto = (id: number, on: boolean) =>
    setScelti((prima) => {
      const dopo = new Set(prima);
      if (on) dopo.add(id);
      else dopo.delete(id);
      return dopo;
    });

  return (
    <section className="rounded-2xl border" aria-labelledby={idTitolo}>
      <form action={esegui}>
        {[...scelti].map((id) => (
          <input key={id} type="hidden" name="id" value={id} />
        ))}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b bg-muted/50 p-4">
          <div>
            <h2 id={idTitolo} className="text-xl font-bold text-primary">
              {titolo} <span className="font-normal text-muted-foreground">({atti.length})</span>
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{descrizione}</p>
          </div>
          {atti.length > 0 && (
            <div className="flex flex-col items-end gap-1">
              <Button type="submit" disabled={inCorso || scelti.size === 0}>
                <Ban aria-hidden className="size-4" />
                {inCorso ? "Salvataggio…" : `Segna Non rilevanti (${scelti.size})`}
              </Button>
              {stato?.errore && (
                <p role="alert" className="text-xs text-destructive">
                  {stato.errore}
                </p>
              )}
              {stato?.segnati !== undefined && (
                <p role="status" className="text-xs text-muted-foreground">
                  {stato.segnati === stato.richiesti
                    ? `${stato.segnati} Atti segnati Non rilevanti.`
                    : `${stato.segnati} Atti su ${stato.richiesti} segnati: gli altri sono stati confermati da una persona nel frattempo.`}
                </p>
              )}
            </div>
          )}
        </div>
        {atti.length === 0 ? (
          <p className="p-6 text-center text-muted-foreground">Nessun Atto proposto per questo motivo.</p>
        ) : (
          <ul className="divide-y">
            <li className="flex items-center gap-3 px-4 py-2 text-sm">
              <Checkbox
                checked={tutti}
                onCheckedChange={(on) => setScelti(on ? new Set(atti.map((a) => a.id)) : new Set())}
                aria-label={`Seleziona tutti gli Atti: ${titolo}`}
              />
              <span className="text-muted-foreground">Seleziona tutti</span>
            </li>
            {atti.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-4">
                <Checkbox
                  checked={scelti.has(a.id)}
                  onCheckedChange={(on) => impostaScelto(a.id, on)}
                  aria-label={`Seleziona ${a.titolo}`}
                  className="mt-1.5"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <Link
                    href={`/normative/${a.id}`}
                    className="font-serif-titolo text-lg leading-snug font-bold text-primary hover:underline focus-visible:underline"
                  >
                    {a.titolo}
                  </Link>
                  <div className="flex flex-wrap items-center gap-1.5 text-sm">
                    <span className="text-muted-foreground">Temi:</span>
                    {a.temi.length === 0 && <span className="text-muted-foreground">nessuno</span>}
                    {a.temi.map((t) => (
                      <Badge key={t.nome} variant={t.monitorato ? "secondary" : "outline"}>
                        {t.nome}
                        {t.monitorato ? "" : " (non monitorato)"}
                      </Badge>
                    ))}
                  </div>
                  <div className="text-sm">
                    <span className="text-muted-foreground">Notizie collegate:</span>
                    {a.notizie.length === 0 ? (
                      <span className="text-muted-foreground"> nessuna</span>
                    ) : (
                      <ul className="mt-1 list-disc pl-5">
                        {a.notizie.map((n) => (
                          <li key={n.id}>{n.titolo}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </form>
    </section>
  );
}
