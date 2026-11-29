import Link from "next/link";
import { X } from "lucide-react";

export type FiltroAttivo = { chiave: string; etichetta: string; valore: string; togli: string };

// I filtri in vigore come chip, ognuno con la sua «×», più «Azzera tutto». Se non ce n'è nessuno non si vede nulla.
export function FiltriAttivi({ filtri, azzera }: { filtri: FiltroAttivo[]; azzera: string }) {
  if (filtri.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Filtri attivi">
      {filtri.map((f) => (
        <Link
          key={f.chiave}
          href={f.togli}
          className="flex items-center gap-1.5 rounded-full bg-primary/10 py-1 pr-2 pl-3 text-sm font-semibold text-primary hover:bg-primary/15"
        >
          <span className="font-normal">{f.etichetta}:</span> {f.valore}
          <X aria-label={`Togli il filtro ${f.etichetta}`} className="size-3.5" />
        </Link>
      ))}
      <Link href={azzera} className="px-2 text-sm font-semibold text-primary underline underline-offset-4">
        Azzera tutto
      </Link>
    </div>
  );
}
