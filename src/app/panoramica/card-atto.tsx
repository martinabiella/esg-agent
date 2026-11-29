import Link from "next/link";
import { Bot, Landmark, Newspaper } from "lucide-react";
import { Avatar, AvatarFallback, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { CardPanoramica } from "@/db/panoramica";
import type { NovitaMostrate } from "@/db/avviso-di-conferma";
import { etichettaGiurisdizione, etichettaStato, etichettaTipoAtto } from "@/lib/etichette";
import { dataCompleta, giornoMese, sigla } from "@/lib/panoramica";
import { segnaAttoControllatoAzione } from "../azioni-avviso";
import { PulsanteControllato } from "../pulsante-controllato";
import { BarraFasi } from "./barra-fasi";

const MAX_AVATAR = 3;

function PulsanteAtto({ attoId, mostrate }: { attoId: number; mostrate: NovitaMostrate }) {
  async function segnaMostrate() {
    "use server";
    return segnaAttoControllatoAzione(attoId, mostrate);
  }
  return <PulsanteControllato azione={segnaMostrate} etichetta="Segna come controllato" variante="default" />;
}

// Da dove arriva la novità, in una riga: la Fonte ufficiale per un cambio di Stato o un
// Atto scoperto dall'agente, altrimenti la testata della Notizia.
function origine(c: CardPanoramica): { testo: string; icona: React.ReactNode } {
  if (c.cambiDiStato.length > 0) return { testo: c.fonteNome ?? "Fonte ufficiale", icona: <Landmark aria-hidden className="size-3.5" /> };
  if (c.nuovo) return { testo: c.fonteNome ? c.fonteNome : "Trovato dall'agente", icona: <Bot aria-hidden className="size-3.5" /> };
  const fonte = c.notizie.find((n) => n.fonte)?.fonte;
  if (fonte) return { testo: fonte, icona: <Newspaper aria-hidden className="size-3.5" /> };
  return { testo: "Catalogo", icona: <Landmark aria-hidden className="size-3.5" /> };
}

export function CardAtto({ card: c }: { card: CardPanoramica }) {
  const { testo, icona } = origine(c);
  const nomeStato = etichettaStato[c.stato as keyof typeof etichettaStato] ?? c.stato;
  const cambio = [...c.cambiDiStato].sort((a, b) => b.data.localeCompare(a.data))[0];
  const clienti = c.impatto.clienti;
  const nascosti = clienti.length - MAX_AVATAR;

  return (
    <li className="flex flex-col rounded-2xl border bg-card p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1.5">
          {icona}
          <span className="truncate">{testo}</span>
        </span>
        <time dateTime={c.ultimoMovimento}>{giornoMese(c.ultimoMovimento)}</time>
      </div>

      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Cosa è successo">
        {c.cambiDiStato.length > 0 && <li><Badge>Cambio di Stato</Badge></li>}
        {c.nuovo && <li><Badge variant="secondary" className="bg-primary/10 text-primary">Nuovo Atto</Badge></li>}
        {c.senzaSettori && <li><Badge variant="outline">Settori da assegnare</Badge></li>}
        {c.daConfermare && (
          <li>
            <Badge variant="outline" className="border-dashed border-primary text-primary">Da confermare</Badge>
          </li>
        )}
        {c.notizie.length > 0 && (
          <li><Badge variant="secondary" className="bg-pesca text-arancio-testo">Notizia</Badge></li>
        )}
      </ul>

      <h3 className="font-serif-titolo mt-3 text-xl leading-snug font-bold text-primary">
        <Link href={`/normative/${c.attoId}`} className="hover:underline focus-visible:underline">
          {c.titolo}
        </Link>
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        {etichettaTipoAtto[c.tipo as keyof typeof etichettaTipoAtto] ?? c.tipo},{" "}
        {etichettaGiurisdizione[c.giurisdizione as keyof typeof etichettaGiurisdizione] ?? c.giurisdizione}
      </p>

      {/* mt-auto: le barre restano allineate tra card affiancate, qualunque sia la lunghezza del titolo. */}
      <div className="mt-auto flex flex-col gap-2 pt-4">
        <BarraFasi stato={c.stato} />
        <p className="text-sm">
          <strong>{nomeStato}</strong>
          {cambio && <> dal {dataCompleta(cambio.data)}</>}
          {c.daConfermare && <span className="text-muted-foreground"> · Riepilogo e Criteri da confermare</span>}
        </p>
        {c.notizie.length > 0 && (
          <p className="text-sm text-muted-foreground">
            <Link href={`/notizie?notizia=${c.notizie[0].id}`} className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              {c.notizie[0].titolo}
            </Link>
            {c.notizie.length > 1 && ` e altre ${c.notizie.length - 1}`}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        {clienti.length > 0 ? (
          <div className="flex items-center gap-2">
            <AvatarGroup>
              {clienti.slice(0, MAX_AVATAR).map((cl) => (
                <Avatar key={cl.id} size="sm" title={cl.ragioneSociale}>
                  <AvatarFallback className="bg-cielo text-[10px] font-bold text-primary">
                    {sigla(cl.ragioneSociale)}
                  </AvatarFallback>
                </Avatar>
              ))}
              {nascosti > 0 && (
                <Avatar size="sm" title={clienti.slice(MAX_AVATAR).map((cl) => cl.ragioneSociale).join(", ")}>
                  <AvatarFallback className="text-[10px] font-bold">+{nascosti}</AvatarFallback>
                </Avatar>
              )}
            </AvatarGroup>
            <Link href={`/normative/${c.attoId}`} className="text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              Tocca {clienti.length} {clienti.length === 1 ? "Cliente" : "Clienti"}
            </Link>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">Nessun Cliente toccato</span>
        )}
        {(c.daConfermare || c.cambiDiStato.length > 0 || c.notizie.some((n) => n.daControllare)) && <PulsanteAtto attoId={c.attoId} mostrate={c.mostrate} />}
      </div>
    </li>
  );
}
