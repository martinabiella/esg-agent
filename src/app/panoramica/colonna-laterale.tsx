import Link from "next/link";
import type { AttoInArrivo, NotiziaNuovaNormativa } from "@/db/panoramica";
import { etichettaGiurisdizione, etichettaStato } from "@/lib/etichette";
import { dataCompleta } from "@/lib/panoramica";
import { segnaNotiziaControllataAzione } from "../azioni-avviso";
import { PulsanteControllato } from "../pulsante-controllato";
import { BarraFasi } from "./barra-fasi";

// Notizie che segnalano una norma non ancora nel catalogo (Avviso di conferma).
export function PossibiliNuoveNormative({ notizie }: { notizie: NotiziaNuovaNormativa[] }) {
  if (notizie.length === 0) return null;
  return (
    <section aria-labelledby="titolo-nuove-normative" className="rounded-3xl bg-pesca p-6">
      <h2 id="titolo-nuove-normative" className="text-lg font-bold">Possibili nuove normative</h2>
      <p className="mt-1 text-sm text-foreground/80">Notizie su norme non ancora nel catalogo</p>
      <ul className="mt-4 flex flex-col gap-3">
        {notizie.map((n) => (
          <li key={n.id} className="rounded-2xl bg-card p-4">
            <Link href={`/notizie?notizia=${n.id}`} className="font-semibold leading-snug hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              {n.titolo}
            </Link>
            <p className="mt-1 text-xs text-muted-foreground">
              {n.fonte}
              {n.data && `, ${dataCompleta(n.data)}`}
            </p>
            <div className="mt-3">
              <PulsanteControllato
                azione={segnaNotiziaControllataAzione}
                id={n.id}
                etichetta="Segna come controllata"
                variante="outline"
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Atti ancora in proposta o in discussione: quello che sta per arrivare.
export function InArrivo({ atti }: { atti: AttoInArrivo[] }) {
  if (atti.length === 0) return null;
  return (
    <section aria-labelledby="titolo-in-arrivo" className="rounded-3xl bg-cielo p-6">
      <h2 id="titolo-in-arrivo" className="text-lg font-bold">In arrivo</h2>
      <p className="mt-1 text-sm text-foreground/80">Atti in proposta o in discussione</p>
      <ul className="mt-4 divide-y divide-foreground/15">
        {atti.map((a) => (
          <li key={a.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
            <Link href={`/normative/${a.id}`} className="font-serif-titolo font-bold leading-snug text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              {a.titolo}
            </Link>
            <div className="flex items-center gap-3 text-sm">
              <BarraFasi stato={a.stato} className="w-24 shrink-0" />
              <span>
                {etichettaStato[a.stato as keyof typeof etichettaStato] ?? a.stato},{" "}
                {etichettaGiurisdizione[a.giurisdizione as keyof typeof etichettaGiurisdizione] ?? a.giurisdizione}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
