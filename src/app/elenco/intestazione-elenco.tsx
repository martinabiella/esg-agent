import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// La fascia azzurra in testa a ogni elenco: titolo, quanti elementi, azione principale,
// ricerca e (in basso) i tab. Stessa forma della home e della scheda dell'Atto.
export function IntestazioneElenco({
  titolo,
  sottotitolo,
  azione,
  ricerca,
  children,
}: {
  titolo: string;
  sottotitolo?: string;
  azione?: React.ReactNode;
  ricerca?: {
    valore: string | null;
    segnaposto: string;
    // Gli altri filtri restano attivi quando si cerca.
    nascosti: Record<string, string>;
  };
  // I tab, attaccati al bordo inferiore della fascia.
  children?: React.ReactNode;
}) {
  return (
    <header className={`-mx-6 -mt-6 bg-cielo px-6 pt-8 ${children ? "" : "pb-6"}`}>
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold text-primary sm:text-5xl">{titolo}</h1>
            {sottotitolo && <p className="mt-2 text-base">{sottotitolo}</p>}
          </div>
          <div className="flex w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
            {ricerca && (
              <form action="" role="search" className="flex w-full max-w-md items-center gap-2 sm:w-80">
                {Object.entries(ricerca.nascosti).map(([k, v]) => (
                  <input key={k} type="hidden" name={k} value={v} />
                ))}
                <div className="relative flex-1">
                  <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    name="q"
                    defaultValue={ricerca.valore ?? ""}
                    maxLength={100}
                    placeholder={ricerca.segnaposto}
                    aria-label={ricerca.segnaposto}
                    className="h-10 rounded-full bg-background pl-9"
                  />
                </div>
                <Button type="submit" className="h-10 rounded-full px-5">Cerca</Button>
              </form>
            )}
            {azione}
          </div>
        </div>
        {children}
      </div>
    </header>
  );
}
