import Link from "next/link";
import { Newspaper } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { IconaSettore } from "@/app/settori/icona-settore";
import { etichettaProvenienza, etichettaStato } from "@/lib/etichette";
import { dataCompleta } from "@/lib/panoramica";
import type { PercorsoStato } from "@/lib/percorso-stato";

export function InSintesi({
  stato,
  percorso,
  tipo,
  recepimentoEntro,
  provenienza,
  scopertoDa,
}: {
  stato: string;
  percorso: PercorsoStato;
  tipo: string;
  recepimentoEntro: string | null;
  provenienza: keyof typeof etichettaProvenienza;
  scopertoDa: string | null;
}) {
  const attuale = percorso.tappe.find((t) => t.condizione === "adesso");
  const vigore = percorso.tappe[3];
  const righe: [string, string][] = [
    ["Stato", `${etichettaStato[stato as keyof typeof etichettaStato] ?? stato}${attuale?.data ? ` dal ${dataCompleta(attuale.data)}` : ""}`],
    ["In vigore", vigore.data ? `Dal ${dataCompleta(vigore.data)}` : "Non ancora"],
  ];
  if (recepimentoEntro) righe.push(["Recepimento", `Entro il ${dataCompleta(recepimentoEntro)}`]);
  else if (tipo === "direttiva") righe.push(["Recepimento", "Data non indicata"]);
  righe.push(["Contenuti", etichettaProvenienza[provenienza]]);
  if (scopertoDa) righe.push(["Scoperto da", scopertoDa]);

  return (
    <section aria-labelledby="titolo-sintesi" className="rounded-3xl bg-primary p-6 text-primary-foreground">
      <h2 id="titolo-sintesi" className="text-lg font-bold">In sintesi</h2>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
        {righe.map(([k, v]) => (
          <div key={k} className="contents">
            <dt>{k}</dt>
            <dd className="font-bold">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function SettoriETemi({
  tuttiISettori,
  settori,
  temi,
}: {
  tuttiISettori: boolean;
  settori: { id: number; nome: string }[];
  temi: { id: number; nome: string }[];
}) {
  return (
    <section aria-labelledby="titolo-settori-temi" className="rounded-3xl border-2 p-6">
      <h2 id="titolo-settori-temi" className="text-lg font-bold text-primary">Settori e Temi</h2>
      <h3 className="mt-4 text-xs font-bold">Settori</h3>
      {tuttiISettori ? (
        <p className="mt-2"><Badge variant="secondary" className="bg-cielo text-primary">Tutti i Settori</Badge></p>
      ) : settori.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nessun Settore collegato.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {settori.map((s) => (
            <li key={s.id}>
              <Link href={`/settori/${s.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-cielo px-3 py-1 text-sm font-bold text-primary hover:underline">
                <IconaSettore nome={s.nome} className="size-3.5" />
                {s.nome}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <h3 className="mt-5 text-xs font-bold">Temi</h3>
      {temi.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Nessun Tema collegato.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {temi.map((t) => (
            <li key={t.id}>
              <Badge variant="outline" className="border-primary text-sm font-bold text-primary">{t.nome}</Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AttiCollegati({ relazioni }: { relazioni: { tipo: string; attoId: number; titolo: string }[] }) {
  return (
    <section aria-labelledby="titolo-collegati" className="rounded-3xl bg-cielo p-6">
      <h2 id="titolo-collegati" className="text-lg font-bold">Atti collegati</h2>
      {relazioni.length === 0 ? (
        <p className="mt-3 text-sm">Nessuna Relazione indicata.</p>
      ) : (
        <ul className="mt-3 divide-y divide-foreground/15">
          {relazioni.map((r) => (
            <li key={`${r.tipo}-${r.attoId}`} className="py-3 first:pt-0 last:pb-0">
              <p className="text-[11px] font-bold tracking-wide uppercase">{r.tipo}</p>
              <Link href={`/normative/${r.attoId}`} className="font-serif-titolo mt-1 block text-lg leading-snug font-bold text-primary hover:underline">
                {r.titolo}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Oltre questo numero la colonna diventa troppo lunga: le altre stanno nella pagina Notizie.
const MAX_NOTIZIE = 5;

export function NotizieCollegate({
  notizie,
}: {
  notizie: { id: number; titolo: string; fonte: string; data: string | null; url: string; daControllare: boolean }[];
}) {
  return (
    <section aria-labelledby="titolo-notizie" className="rounded-3xl bg-pesca p-6">
      <h2 id="titolo-notizie" className="text-lg font-bold">Notizie collegate</h2>
      {notizie.length === 0 ? (
        <p className="mt-3 text-sm">Nessuna Notizia collegata.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {notizie.slice(0, MAX_NOTIZIE).map((n) => (
            <li key={n.id} className="rounded-2xl bg-card p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold">
                {n.daControllare && <span className="size-2 rounded-full bg-arancio" aria-label="Da controllare" role="img" />}
                <Newspaper aria-hidden className="size-3.5" />
                {n.fonte}{n.data && `, ${dataCompleta(n.data)}`}
              </p>
              <a href={n.url} target="_blank" rel="noreferrer" className="mt-2 block font-bold leading-snug hover:underline">
                {n.titolo}
              </a>
            </li>
          ))}
        </ul>
      )}
      {notizie.length > MAX_NOTIZIE && (
        <p className="mt-3 text-sm">
          Altre {notizie.length - MAX_NOTIZIE} Notizie collegate nella pagina{" "}
          <Link href="/notizie" className="font-bold underline">Notizie</Link>.
        </p>
      )}
    </section>
  );
}
