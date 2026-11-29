import { cn } from "@/lib/utils";
import { etichettaStato } from "@/lib/etichette";
import { FASI_STATO, faseStato } from "@/lib/panoramica";

// Quattro tappe (proposta, in discussione, approvato, in vigore): le passate in blu,
// quella attuale in arancio. Non è solo colore: la barra ha un'etichetta testuale e
// lo Stato è scritto accanto.
export function BarraFasi({ stato, className }: { stato: string; className?: string }) {
  const fase = faseStato(stato);
  const nome = etichettaStato[stato as keyof typeof etichettaStato] ?? stato;
  return (
    <div
      role="img"
      aria-label={fase === null ? `Stato: ${nome}` : `Fase ${fase} di ${FASI_STATO.length}: ${nome}`}
      className={cn("flex gap-1", className)}
    >
      {FASI_STATO.map((f, i) => (
        <span
          key={f}
          className={cn(
            "h-1.5 flex-1 rounded-full",
            fase === null || i + 1 > fase ? "bg-muted" : i + 1 === fase ? "bg-arancio" : "bg-primary",
          )}
        />
      ))}
    </div>
  );
}
