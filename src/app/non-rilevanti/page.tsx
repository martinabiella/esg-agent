import { Suspense } from "react";
import Link from "next/link";
import { Caricamento } from "@/app/caricamento";
import { IntestazioneElenco } from "@/app/elenco/intestazione-elenco";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { elencoNonRilevanti } from "@/db/non-rilevanti";
import { etichettaGiurisdizione, etichettaStato } from "@/lib/etichette";
import { RipristinaAtto } from "./ripristina-atto";

export const metadata = { title: "Non rilevanti · Monitoraggio ESG" };

export default function NonRilevantiPage() {
  return (
    <Suspense fallback={<Caricamento />}>
      <Elenco />
    </Suspense>
  );
}

async function Elenco() {
  const atti = await elencoNonRilevanti();
  return (
    <>
      <IntestazioneElenco
        titolo="Non rilevanti"
        sottotitolo={`${atti.length} ${atti.length === 1 ? "Atto" : "Atti"} escluso dalle viste normali e dall'Avviso di conferma. L'agente non li ripropone.`}
        azione={
          <Button className="h-10 rounded-full px-5" render={<Link href="/non-rilevanti/pulizia" />}>
            Proposte di pulizia
          </Button>
        }
      />
      <div className="mx-auto max-w-7xl py-6">
        <div className="overflow-hidden rounded-2xl border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="h-11 w-[40%] font-bold">Titolo</TableHead>
                <TableHead className="h-11 font-bold">Identificativo</TableHead>
                <TableHead className="h-11 font-bold">Giurisdizione</TableHead>
                <TableHead className="h-11 font-bold">Stato</TableHead>
                <TableHead className="h-11" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {atti.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    Nessun Atto segnato come Non rilevante.
                  </TableCell>
                </TableRow>
              )}
              {atti.map((a) => (
                <TableRow key={a.id} className="align-top hover:bg-muted/40">
                  <TableCell className="py-4 whitespace-normal">
                    <Link
                      href={`/normative/${a.id}`}
                      className="font-serif-titolo text-lg leading-snug font-bold text-primary hover:underline focus-visible:underline"
                    >
                      {a.titolo}
                    </Link>
                  </TableCell>
                  <TableCell className="py-4">
                    {a.identificativo ?? <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="py-4">{etichettaGiurisdizione[a.giurisdizione]}</TableCell>
                  <TableCell className="py-4">{etichettaStato[a.stato]}</TableCell>
                  <TableCell className="py-4">
                    <RipristinaAtto id={a.id} titolo={a.titolo} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </>
  );
}
