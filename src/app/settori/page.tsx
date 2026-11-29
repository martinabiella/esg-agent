import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Caricamento } from "@/app/caricamento";
import { IntestazioneElenco } from "@/app/elenco/intestazione-elenco";
import { elencoSettoriConConteggi } from "@/db/settori";
import { pulisciRicerca } from "@/lib/ricerca";
import { Esito } from "./esito";
import { GrigliaSettori } from "./tabella-settori";

export const metadata = { title: "Settori · Monitoraggio ESG" };

export default function SettoriPage(props: PageProps<"/settori">) {
  return (
    <Suspense fallback={<Caricamento />}>
      <Elenco searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Elenco({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const tutti = await elencoSettoriConConteggi();
  const q = pulisciRicerca(params.q);
  // Sono una ventina: si filtrano qui, senza una query in più.
  const settori = q
    ? tutti.filter((s) => `${s.nome} ${s.descrizione}`.toLowerCase().includes(q.toLowerCase()))
    : tutti;

  return (
    <>
      <IntestazioneElenco
        titolo="Settori"
        sottotitolo={`${settori.length} ${settori.length === 1 ? "Settore" : "Settori"}${q ? " con la ricerca scelta" : ""}`}
        ricerca={{ valore: q, segnaposto: "Cerca un Settore", nascosti: {} }}
        azione={
          <Button className="h-10 rounded-full px-5" render={<Link href="/settori/nuovo" />}>
            <Plus aria-hidden className="size-4" />
            Nuovo Settore
          </Button>
        }
      />
      <div className="mx-auto max-w-7xl py-6">
        <Esito esito={params.esito} />
        <GrigliaSettori settori={settori} filtrati={q !== null} />
      </div>
    </>
  );
}
