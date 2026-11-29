"use client";

import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TUTTI = "__tutti";

// Un filtro a tendina che si applica appena scelto, senza pulsante «Filtra». Ogni opzione
// porta l'indirizzo già costruito dal server: qui si fa solo la navigazione.
export function FiltroSelect({
  etichetta,
  valore,
  tutti,
  opzioni,
  className,
}: {
  etichetta: string;
  valore: string | null;
  tutti: { etichetta: string; href: string };
  opzioni: { valore: string; etichetta: string; href: string }[];
  className?: string;
}) {
  const router = useRouter();
  const items = [{ value: TUTTI, label: tutti.etichetta }, ...opzioni.map((o) => ({ value: o.valore, label: o.etichetta }))];
  return (
    <div className="flex flex-col gap-1 text-sm">
      <span id={`filtro-${etichetta}`} className="font-bold">{etichetta}</span>
      <Select
        value={valore ?? TUTTI}
        items={items}
        onValueChange={(v) => {
          const href = v === TUTTI ? tutti.href : opzioni.find((o) => o.valore === v)?.href;
          if (href) router.push(href);
        }}
      >
        <SelectTrigger aria-labelledby={`filtro-${etichetta}`} className={className ?? "h-10 min-w-48 rounded-full bg-background px-4"}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={TUTTI}>{tutti.etichetta}</SelectItem>
          {opzioni.map((o) => (
            <SelectItem key={o.valore} value={o.valore}>
              {o.etichetta}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
