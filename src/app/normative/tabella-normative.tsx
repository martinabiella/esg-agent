import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarraFasi } from "@/app/panoramica/barra-fasi";
import { IconaSettore } from "@/app/settori/icona-settore";
import { ThOrdinabile } from "@/app/elenco/th-ordinabile";
import type { RigaNormativa } from "@/db/lista-normative";
import { etichettaGiurisdizione, etichettaStato, etichettaTipoAtto } from "@/lib/etichette";
import type { ColonnaAtti } from "@/lib/filtri-atti";
import type { Ordine } from "@/lib/elenco";
import { dataCompleta, sigla } from "@/lib/panoramica";

const MAX_CHIP = 2;
const MAX_AVATAR = 3;

// Al massimo due chip e «+N» per il resto, con l'elenco completo nel tooltip: le colonne dei
// Settori e dei Temi non devono mangiare la pagina.
function Chip({ voci, variante }: { voci: { id: number; nome: string }[]; variante: "settore" | "tema" }) {
  if (voci.length === 0) return null;
  const mostrate = voci.slice(0, MAX_CHIP);
  const altre = voci.slice(MAX_CHIP);
  return (
    <ul className="flex flex-wrap gap-1" aria-label={variante === "settore" ? "Settori" : "Temi"}>
      {mostrate.map((v) => (
        <li key={v.id}>
          <Badge
            variant={variante === "tema" ? "outline" : "secondary"}
            className={variante === "tema" ? "border-primary/40 text-primary" : "gap-1 bg-cielo text-primary"}
          >
            {variante === "settore" && <IconaSettore nome={v.nome} className="size-3" />}
            {v.nome}
          </Badge>
        </li>
      ))}
      {altre.length > 0 && (
        <li>
          <Badge variant="outline" title={altre.map((v) => v.nome).join(", ")}>
            +{altre.length}
          </Badge>
        </li>
      )}
    </ul>
  );
}

export function TabellaNormative({
  righe,
  filtriAttivi,
  ordine,
  hrefOrdine,
}: {
  righe: RigaNormativa[];
  filtriAttivi: boolean;
  ordine: Ordine<ColonnaAtti>;
  hrefOrdine: (colonna: ColonnaAtti) => string;
}) {
  const th = (colonna: ColonnaAtti, etichetta: string, className?: string) => (
    <ThOrdinabile
      etichetta={etichetta}
      href={hrefOrdine(colonna)}
      ordinata={ordine.colonna === colonna}
      discendente={ordine.discendente}
      className={className}
    />
  );

  return (
    <div className="mt-4 overflow-hidden rounded-2xl border">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            {th("titolo", "Titolo", "h-11 w-[40%]")}
            {th("stato", "Stato", "h-11")}
            <TableHead className="h-11 font-bold">Clienti</TableHead>
            <TableHead className="hidden h-11 font-bold lg:table-cell">Settori e Temi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {righe.length === 0 && (
            <TableRow>
              <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                {filtriAttivi
                  ? "Nessun Atto normativo corrisponde ai filtri scelti."
                  : "Nessun Atto normativo presente."}
              </TableCell>
            </TableRow>
          )}
          {righe.map((r) => {
            const nomeStato = etichettaStato[r.stato];
            const clienti = r.impatto.clienti;
            return (
              <TableRow key={r.id} className="relative align-top hover:bg-muted/40">
                <TableCell className="py-4 whitespace-normal">
                  {/* Il link copre tutta la riga: ci si clicca ovunque, ma resta un solo link per i lettori di schermo. */}
                  <Link
                    href={`/normative/${r.id}`}
                    title={r.titolo}
                    className="font-serif-titolo line-clamp-2 text-lg leading-snug font-bold text-primary after:absolute after:inset-0 hover:underline focus-visible:underline"
                  >
                    {r.titolo}
                  </Link>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                    <span>
                      {etichettaTipoAtto[r.tipo as keyof typeof etichettaTipoAtto] ?? r.tipo}{" "}
                      {etichettaGiurisdizione[r.giurisdizione]}
                    </span>
                    {r.identificativo && <span>· {r.identificativo}</span>}
                    {r.daConfermare && (
                      <Badge variant="outline" className="border-dashed border-primary text-[10px] tracking-wide text-primary uppercase">
                        Da confermare
                      </Badge>
                    )}
                  </p>
                </TableCell>
                <TableCell className="py-4">
                  <div className="w-28">
                    <BarraFasi stato={r.stato} />
                  </div>
                  <p className="mt-2 text-sm font-bold">{nomeStato}</p>
                  {r.statoDal && <p className="text-xs text-muted-foreground">dal {dataCompleta(r.statoDal)}</p>}
                </TableCell>
                <TableCell className="py-4">
                  {clienti.length === 0 ? (
                    <span className="text-sm text-muted-foreground">Nessuno</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="flex gap-0.5">
                        {clienti.slice(0, MAX_AVATAR).map((c) => (
                          <Avatar key={c.id} title={c.ragioneSociale}>
                            <AvatarFallback className="bg-cielo text-[11px] font-bold text-primary">
                              {sigla(c.ragioneSociale)}
                            </AvatarFallback>
                          </Avatar>
                        ))}
                      </div>
                      <span className="text-sm">
                        {r.impatto.applicabili > 0 && (
                          <span className="block font-semibold text-primary">
                            {r.impatto.applicabili} {r.impatto.applicabili === 1 ? "applicabile" : "applicabili"}
                          </span>
                        )}
                        {r.impatto.daVerificare > 0 && (
                          <span className="block font-semibold text-arancio-testo">{r.impatto.daVerificare} da verificare</span>
                        )}
                      </span>
                    </div>
                  )}
                </TableCell>
                <TableCell className="hidden py-4 lg:table-cell">
                  <div className="flex flex-col gap-1.5">
                    {r.tuttiISettori ? (
                      <Badge variant="secondary" className="w-fit bg-cielo text-primary">Tutti i Settori</Badge>
                    ) : (
                      <Chip voci={r.settori} variante="settore" />
                    )}
                    <Chip voci={r.temi} variante="tema" />
                    {!r.tuttiISettori && r.settori.length === 0 && r.temi.length === 0 && (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
