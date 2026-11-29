import Link from "next/link";
import { cn } from "@/lib/utils";

export type VoceTab = { chiave: string; etichetta: string; href: string; conteggio: number; attiva: boolean };

// Tab per un filtro a valore singolo (per esempio lo Stato): sono link, quindi funzionano
// senza JavaScript e la vista sta nell'indirizzo. Attaccati al bordo inferiore della fascia.
export function TabFiltro({ etichetta, voci }: { etichetta: string; voci: VoceTab[] }) {
  return (
    <nav aria-label={etichetta} className="-mb-px flex gap-1 overflow-x-auto">
      {voci.map((v) => (
        <Link
          key={v.chiave}
          href={v.href}
          aria-current={v.attiva ? "true" : undefined}
          className={cn(
            "flex shrink-0 items-center gap-2 rounded-t-xl px-5 py-3 text-sm font-semibold whitespace-nowrap",
            v.attiva ? "bg-background text-primary" : "bg-background/50 hover:bg-background/80",
            v.conteggio === 0 && !v.attiva && "text-foreground/60",
          )}
        >
          {v.etichetta}
          <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", v.attiva ? "bg-arancio text-foreground" : "bg-background")}>
            {v.conteggio}
          </span>
        </Link>
      ))}
    </nav>
  );
}
