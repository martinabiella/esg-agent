import { Badge } from "@/components/ui/badge";
import { etichettaStato } from "@/lib/etichette";
import { dataCompleta } from "@/lib/panoramica";
import type { PercorsoStato } from "@/lib/percorso-stato";
import { cn } from "@/lib/utils";

const chiRegistra: Record<string, string> = {
  agente: "Rilevato dall'agente",
  fonte_ufficiale: "Da una Fonte ufficiale",
  persona: "Inserito da una persona",
};

// Le quattro tappe dello Stato: le passate in blu, quella attuale in arancio, le future in grigio.
// Ogni tappa dice quando è stata raggiunta e chi l'ha registrata, quindi il colore non è l'unica informazione.
export function PercorsoDelloStato({
  percorso,
  confermatoIl,
}: {
  percorso: PercorsoStato;
  confermatoIl: Date | null;
}) {
  return (
    <section aria-labelledby="titolo-percorso">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titolo-percorso" className="text-2xl font-bold text-primary">Percorso dello Stato</h2>
        <p className="text-sm text-muted-foreground">
          {confermatoIl
            ? `Ultima conferma da una Fonte ufficiale: ${dataCompleta(confermatoIl.toISOString())}`
            : "Lo Stato non è ancora confermato da una Fonte ufficiale"}
        </p>
      </div>
      <ol className="mt-4 grid grid-cols-2 gap-x-1 gap-y-5 md:grid-cols-4">
        {percorso.tappe.map((t) => (
          <li key={t.stato} aria-current={t.condizione === "adesso" ? "step" : undefined}>
            <span
              className={cn(
                "block h-1.5 rounded-full",
                t.condizione === "passata" ? "bg-primary" : t.condizione === "adesso" ? "bg-arancio" : "bg-muted",
              )}
            />
            <p className={cn("mt-3 flex flex-wrap items-center gap-2 font-bold", t.condizione === "futura" ? "text-muted-foreground" : "text-primary")}>
              {etichettaStato[t.stato]}
              {t.condizione === "adesso" && (
                <Badge variant="secondary" className="bg-pesca text-[10px] tracking-wide text-arancio-testo uppercase">
                  Adesso
                </Badge>
              )}
            </p>
            <p className="mt-1.5 text-sm">
              {t.data
                ? `${t.condizione === "adesso" ? "dal " : ""}${dataCompleta(t.data)}`
                : t.condizione === "futura"
                  ? "Non ancora"
                  : "Data non registrata"}
            </p>
            {t.data && t.provenienza && (
              <p className="text-sm text-muted-foreground">{chiRegistra[t.provenienza] ?? t.provenienza}</p>
            )}
          </li>
        ))}
      </ol>
      {percorso.modificatoDal && (
        <p className="mt-3 text-sm text-muted-foreground">
          Poi modificato: ultima modifica il {dataCompleta(percorso.modificatoDal)}.
        </p>
      )}
      {percorso.abrogatoDal && (
        <p className="mt-3 text-sm font-semibold text-destructive">
          Atto abrogato dal {dataCompleta(percorso.abrogatoDal)}.
        </p>
      )}
    </section>
  );
}
