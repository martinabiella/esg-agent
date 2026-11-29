import { Badge } from "@/components/ui/badge";
import { riepilogoSoglie } from "@/lib/soglie";
import { cn } from "@/lib/utils";

// I Criteri di applicabilità: soglie come chip e condizioni libere. Il bordo tratteggiato e il
// badge dicono che sono ancora da confermare (non solo il colore).
export function CriteriDiApplicabilita({
  soglie,
  testo,
  confermati,
}: {
  soglie: unknown;
  testo: string;
  confermati: boolean;
}) {
  const { chip, regola } = riepilogoSoglie(soglie);
  const vuoti = chip.length === 0 && testo === "";
  return (
    <section
      aria-labelledby="titolo-criteri"
      className={cn("rounded-3xl border-2 p-6", confermati ? "border-border" : "border-dashed border-primary")}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titolo-criteri" className="text-2xl font-bold text-primary">Criteri di applicabilità</h2>
        {confermati ? (
          <Badge variant="secondary" className="text-[11px] tracking-wide uppercase">Confermati</Badge>
        ) : (
          <Badge variant="outline" className="border-dashed border-primary text-[11px] tracking-wide text-primary uppercase">
            Da confermare
          </Badge>
        )}
      </div>

      {vuoti ? (
        <p className="mt-4 text-sm text-muted-foreground">Nessun criterio indicato.</p>
      ) : (
        <>
          {chip.length > 0 && (
            <>
              <p className="mt-4 text-sm text-muted-foreground">
                {regola === "tutte" ? (
                  <>Si applica a chi rispetta <strong className="text-foreground">tutte</strong> le soglie:</>
                ) : regola ? (
                  <>Si applica a chi rispetta <strong className="text-foreground">{regola}</strong> le soglie:</>
                ) : (
                  "Soglie:"
                )}
              </p>
              <ul className="mt-3 flex flex-wrap gap-3">
                {chip.map((c, i) => (
                  <li key={`${c.etichetta}-${i}`} className="rounded-xl bg-cielo px-4 py-3">
                    {c.etichetta && <p className="text-xs font-bold">{c.etichetta}</p>}
                    <p className="text-lg font-bold text-primary">{c.valore}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
          {testo && (
            <>
              <p className="mt-5 text-xs font-bold">Altre condizioni</p>
              <p className="mt-1 max-w-prose whitespace-pre-line">{testo}</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
